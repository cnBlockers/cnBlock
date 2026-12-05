// Writes dist/userscript/cnblock.user.js: a loader that @requires cnBlock's files from the git
// remote, each pinned by commit and SHA-256, so a changed or swapped file is refused.
//
// Usage: node tools/userscript.mjs [ref] [remote]
//   ref     tag or commit to load, already pushed to the remote (default HEAD)
//   remote  git remote to load from, GitHub or Forgejo (default github)
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import manifest from "../src/manifest.json" with { type: "json" }
import pkg from "../package.json" with { type: "json" }

const [ref = "HEAD", remote = "github"] = process.argv.slice(2)
const git = (...args) => execFileSync("git", args)
const text = (...args) =>
    git(...args)
        .toString()
        .trim()

const sha = text("rev-parse", `${ref}^{commit}`)
const { host, pathname } = new URL(text("remote", "get-url", remote))
const repo = pathname.replace(/\.git$/, "")
const urlOf = (path) =>
    host === "github.com"
        ? `https://raw.githubusercontent.com${repo}/${sha}/${path}`
        : `https://${host}${repo}/raw/commit/${sha}/${path}`

// Files in load order; the page-world script (pixiv-page.js) has no place in a userscript
const [core, ...sites] = manifest.content_scripts.filter((s) => s.world !== "MAIN")
const files = [
    "userscript/shim.js",
    ...new Set([core, ...sites].flatMap((s) => s.js.map((f) => `src/${f}`))),
    "userscript/main.js",
]
const blob = (path) => git("show", `${sha}:${path}`)

// A site script must guard itself with the hosts the manifest matches it to
for (const { js, matches } of sites) {
    for (const file of js.filter((f) => f !== "sites/lookup.js")) {
        for (const { hostname } of matches.map((m) => new URL(m))) {
            if (!blob(`src/${file}`).includes(`"${hostname}"`)) {
                throw new Error(`src/${file} has no onHost guard for ${hostname}`)
            }
        }
    }
}

const requires = files.map((path) => {
    const hash = createHash("sha256").update(blob(path)).digest("hex")
    return `// @require      ${urlOf(path)}#sha256=${hash}`
})
// Userscripts (Safari) knows only the dotted names for values and has no menu or listener
const grants = ["GM.getValue", "GM.setValue", "GM_addValueChangeListener", "GM_registerMenuCommand"]
const version = `${manifest.version}.${text("rev-list", "--count", sha)}`

const script = `// ==UserScript==
// @name         cnBlock
// @namespace    https://github.com/cnBlockers/cnBlock
// @version      ${version}
// @description  ${pkg.description}
// @match        http://*/*
// @match        https://*/*
// @run-at       document-start
// @noframes
${grants.map((g) => `// @grant        ${g}`).join("\n")}
${requires.join("\n")}
// ==/UserScript==

// The files above are cnBlock's own, pinned to commit ${sha.slice(0, 10)}.
`

mkdirSync("dist/userscript", { recursive: true })
writeFileSync("dist/userscript/cnblock.user.js", script)
console.log(`Wrote dist/userscript/cnblock.user.js ${version} (${files.length} files, ${sha})`)
