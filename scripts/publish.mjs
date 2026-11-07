import { spawn, spawnSync } from "node:child_process"
import { cp, readFile, rm, writeFile } from "node:fs/promises"
import { createInterface } from "node:readline"
import { setTimeout as sleep } from "node:timers/promises"

// Submits the current version to the Chrome Web Store or AMO, or signs a dev xpi.
// Idea from gorhill/publish-extension (MIT): secrets in the Keychain, a confirm prompt.
// A missing secret is asked for once and saved in the Keychain under the account cblock.

const amoKeys = "https://addons.mozilla.org/developers/addon/api/key/"
const cwsDocs = "https://developer.chrome.com/docs/webstore/using-api"

/** What each secret is and where to get it, shown when it is missing. */
const sources = {
    amo_api_key: ["JWT issuer (API key)", amoKeys],
    amo_secret: ["JWT secret (API secret)", amoKeys],
    cws_id: ["OAuth client ID", cwsDocs],
    cws_secret: ["OAuth client secret", cwsDocs],
    cws_refresh: ["OAuth refresh token", cwsDocs],
    cws_publisher: ["publisher ID", cwsDocs],
    cws_item: ["item ID", cwsDocs],
}

const targets = {
    chrome: "the Chrome Web Store for review",
    firefox: "AMO for review",
    xpi: "AMO to sign as the unlisted cBlock Dev",
}
const target = process.argv[2]
if (!(target in targets)) {
    console.error("Usage: node scripts/publish.mjs chrome|firefox|xpi")
    process.exit(1)
}

const manifest = JSON.parse(await readFile("src/manifest.json", "utf8"))
const { version } = manifest

/** Reads a line from the terminal, hidden when asked; Ctrl+C quits. */
function ask(/** @type {string} */ prompt, hidden = false) {
    const script = `read -r${hidden ? "s" : ""} -p "$1" line && printf %s "$line"`
    const { status, stdout } = spawnSync("bash", ["-c", script, "ask", prompt], {
        stdio: ["inherit", "pipe", "inherit"],
        encoding: "utf8",
    })
    if (status !== 0) process.exit(1)
    if (hidden) console.log()
    return stdout
}

ask(`Send cBlock ${version} to ${targets[target]}? Press Enter: `)

/** Reads a secret from the macOS Keychain, asking for it and saving it when missing. */
function secret(/** @type {keyof typeof sources} */ name) {
    const args = `-a cblock -s ${name}`
    const found = spawnSync("security", ["find-generic-password", "-w", ...args.split(" ")], {
        encoding: "utf8",
    })
    if (found.status === 0) return found.stdout.trim()

    const [label, url] = sources[name]
    console.log(`Missing ${name}. Get it at ${url}`)
    const value = ask(`type ${label}: `, true)
    if (!value || ask("retype: ", true) !== value) {
        console.log("Empty or not the same, try again.")
        return secret(name)
    }

    // Sent on stdin, so the value never shows in the process list
    const input = `add-generic-password ${args} -w "${value}"\n`
    spawnSync("security", ["-i"], { input, stdio: ["pipe", "inherit", "inherit"] })
    return secret(name)
}

/** Returns the JSON body, or throws with it on an HTTP error. */
async function json(/** @type {Response} */ res) {
    const body = await res.json()
    if (!res.ok) throw new Error(`${res.status} ${res.url}\n${JSON.stringify(body, null, 2)}`)
    return body
}

/** Uploads the Chrome zip, waits for processing, then submits it for review. */
async function chrome() {
    const token = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        body: new URLSearchParams({
            client_id: secret("cws_id"),
            client_secret: secret("cws_secret"),
            refresh_token: secret("cws_refresh"),
            grant_type: "refresh_token",
        }),
    })
    const headers = { Authorization: `Bearer ${(await json(token)).access_token}` }
    const api = "https://chromewebstore.googleapis.com"
    const item = `publishers/${secret("cws_publisher")}/items/${secret("cws_item")}`

    const zip = await readFile(`web-ext-artifacts/cblock-chrome-${version}.zip`)
    const upload = await fetch(`${api}/upload/v2/${item}:upload`, {
        method: "POST",
        headers,
        body: zip,
    })
    let state = (await json(upload)).uploadState
    console.log("Upload:", state)

    // The docs name both IN_PROGRESS and UPLOAD_IN_PROGRESS
    while (state.includes("IN_PROGRESS")) {
        await sleep(5000)
        state = (await json(await fetch(`${api}/v2/${item}:fetchStatus`, { headers })))
            .lastAsyncUploadState
        console.log("Upload:", state)
    }
    if (state !== "SUCCEEDED") throw new Error(`Upload ended with ${state}`)

    const publish = await fetch(`${api}/v2/${item}:publish`, { method: "POST", headers })
    const result = await json(publish)
    console.log("Submitted:", result.state, result.warningInfo ?? "")
}

/**
 * Runs `web-ext sign` with the AMO keys and exits with its code.
 * With `showUrl`, it also prints the signed xpi's URL, which only the verbose log has.
 */
function sign(/** @type {string[]} */ args, showUrl = false) {
    const env = {
        ...process.env,
        WEB_EXT_API_KEY: secret("amo_api_key"),
        WEB_EXT_API_SECRET: secret("amo_secret"),
    }
    const bin = "node_modules/.bin/web-ext"
    const flags = showUrl ? ["--verbose"] : []
    const child = spawn(bin, ["sign", ...flags, ...args], {
        stdio: ["inherit", "pipe", "pipe"],
        env,
    })

    // Show the URL and the normal lines; drop the debug lines that verbose adds
    const show = (/** @type {string} */ line) => {
        const url = /GETing URL: (\S+\/downloads\/file\/\S+)/.exec(line)?.[1]
        if (url) console.log("Signed xpi URL:", url)
        else if (!showUrl || !/\]\[(debug|trace)\]/.test(line)) console.log(line)
    }
    for (const out of [child.stdout, child.stderr]) createInterface({ input: out }).on("line", show)

    child.on("error", console.error)
    child.on("close", (code) => process.exit(code ?? 1))
}

/** Submits the Firefox build to the listed channel, without waiting. */
function firefox() {
    sign(["-s", "dist/firefox", "--channel", "listed", "--approval-timeout", "0"])
}

/** Signs a copy of the Firefox build as a separate unlisted add-on, off the listing. */
async function xpi() {
    const dir = "dist/firefox-dev"
    const dev = JSON.parse(await readFile("dist/firefox/manifest.json", "utf8"))
    dev.name += " Dev"
    dev.browser_specific_settings.gecko.id = "cblock-dev@cblock"

    // AMO takes each version once, so a fourth part counts minutes
    const base = version.split(".").slice(0, 3).join(".")
    dev.version = `${base}.${Math.floor(Date.now() / 60000)}`

    await rm(dir, { recursive: true, force: true })
    await cp("dist/firefox", dir, { recursive: true })
    await writeFile(`${dir}/manifest.json`, JSON.stringify(dev, null, 2))
    console.log("Signing", dev.version, "from", dir)

    sign(["-s", dir, "--channel", "unlisted", "-a", "web-ext-artifacts/signed"], true)
}

await { chrome, firefox, xpi }[target]()
