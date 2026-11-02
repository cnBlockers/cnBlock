import { watch } from "node:fs"
import { spawn } from "node:child_process"
import { cp, readFile, rm, writeFile } from "node:fs/promises"

const [target, flag, cmd, ...args] = process.argv.slice(2)
if (target !== "chrome" && target !== "firefox") {
    console.error("Usage: node scripts/build.mjs chrome|firefox [--watch <command>]")
    process.exit(1)
}
const out = `dist/${target}`

// Store copy of src without $schema; Chrome also gets a service worker and no Firefox keys.
// Release builds drop clipboardWrite, which hides the debug-only copy menu item.
async function build() {
    const manifest = JSON.parse(await readFile("src/manifest.json", "utf8"))
    delete manifest.$schema
    if (flag !== "--watch") {
        manifest.permissions = manifest.permissions.filter((p) => p !== "clipboardWrite")
    }
    if (target === "chrome") {
        delete manifest.browser_specific_settings
        manifest.background = { service_worker: manifest.background.scripts[0] }
    }

    await cp("src", out, { recursive: true })
    await writeFile(`${out}/manifest.json`, JSON.stringify(manifest, null, 2))
}

await rm(out, { recursive: true, force: true })
await build()

// With `--watch <command>`: run the command and rebuild on src changes until it exits.
if (flag === "--watch") {
    let timer
    watch("src", { recursive: true }, () => {
        clearTimeout(timer)
        timer = setTimeout(() => build().catch(console.error), 100)
    })
    spawn(cmd, args, { stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 0))
}
