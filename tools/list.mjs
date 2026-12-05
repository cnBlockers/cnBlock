// Writes the company table as JSON for the company list page on the website.
// Usage: node tools/list.mjs [out], by default into the site repo next to this one.

import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { runInNewContext } from "node:vm"

const out =
    process.argv[2] ??
    fileURLToPath(
        new URL("../../cnblockers.github.io/docs/cnblock/companies.json", import.meta.url),
    )
const code =
    readFileSync(new URL("../src/lib/companies.js", import.meta.url), "utf8") +
    readFileSync(new URL("../src/lib/shop-brands.js", import.meta.url), "utf8")

// The file is a classic script, so its last expression hands back what we need
const { COMPANIES, GENRES, SHOP_BRANDS } = runInNewContext(
    `${code}\n;({ COMPANIES, GENRES, SHOP_BRANDS })`,
)

/** A company's names: store names first, as they keep their capitals, without repeats. */
function namesOf(c) {
    const all = [...(c.studios ?? []), ...GENRES.flatMap((g) => c[g] ?? [])].map((s) => {
        // Drop the regex parts of a spelling: a lookbehind, a lookahead and escapes
        const name = (typeof s === "string" ? s : s.name)
            .replace(/^\(\?<[=!][^)]*\)/, "")
            .replace(/\(\?.*$/, "")
            .replace(/\\(.)/g, "$1")
        return name.toLowerCase() === c.company.toLowerCase() ? c.company : name
    })
    const seen = new Set()
    return all.filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
}

/** A company's genres in table order; Steam studio names count as games. */
const genresOf = (c) => GENRES.filter((g) => c[g]?.length || (g === "games" && c.studios))

const list = [
    ...COMPANIES.map((c) => ({
        company: c.company,
        genres: genresOf(c),
        domains: c.domains ?? [],
        names: namesOf(c),
        seenOn: c.seenOn ?? [],
        note: c.note ?? "",
    })),
    // Shop brands: names that count in shop product titles only
    ...SHOP_BRANDS.map((b) => ({
        company: b.brand,
        genres: ["shop"],
        domains: [],
        names: b.names.map((n) => (typeof n === "string" ? n : n.name)),
        seenOn: b.seenOn,
        note: b.note,
    })),
]
writeFileSync(out, `${JSON.stringify(list, null, 4)}\n`)
console.log(`${list.length} companies to ${out}`)
