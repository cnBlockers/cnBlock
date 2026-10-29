import { watch } from "node:fs"
import { spawn } from "node:child_process"
import { cp, readFile, rm, writeFile } from "node:fs/promises"

const out = "dist/chrome"

// Chrome copy of src: the background is a service worker and Firefox keys are dropped.
async function build() {
    const manifest = JSON.parse(await readFile("src/manifest.json", "utf8"))
    delete manifest.browser_specific_settings
    manifest.background = { service_worker: manifest.background.scripts[0] }

    await cp("src", out, { recursive: true })
    await writeFile(`${out}/manifest.json`, JSON.stringify(manifest, null, 2))
}

await rm(out, { recursive: true, force: true })
await build()

// With `--watch <command>`: run the command and rebuild on src changes until it exits.
const [flag, cmd, ...args] = process.argv.slice(2)
if (flag === "--watch") {
    let timer
    watch("src", { recursive: true }, () => {
        clearTimeout(timer)
        timer = setTimeout(() => build().catch(console.error), 100)
    })
    spawn(cmd, args, { stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 0))
}
