// Checks built from the company table: sites, names in text, product titles and studios.

/** @param {Spelling} s */
const nameOf = (s) => (typeof s === "string" ? s : s.name)

/**
 * A check for spellings in text, which gives the text that matched.
 *
 * @param {Spelling[]} spellings
 * @returns {(text: string) => string | null}
 */
function matcher(spellings) {
    /** @type {string[]} */
    const words = []
    /** @type {string[]} */
    const any = []
    /** @type {string[]} */
    const caps = []
    for (const s of spellings) {
        const name = nameOf(s)
        if (typeof s !== "string" && s.caps) caps.push(name)
        else if (/^[a-z0-9 -]+$/i.test(name)) words.push(name)
        else any.push(name)
    }

    // Digits may follow a word (Qwen3), and letters may follow a word ending in one (GLM-4V)
    const tail = (/** @type {string} */ w) => (/\d$/.test(w) ? "(?!\\d)" : "(?![a-z])")
    const tests = [
        words.length && new RegExp(`\\b(?:${words.map((w) => w + tail(w)).join("|")})`, "i"),
        any.length && new RegExp(any.join("|")),
        caps.length && new RegExp(`\\b(?:${caps.join("|")})\\b`),
    ].filter((r) => r instanceof RegExp)
    return (text) => {
        for (const r of tests) {
            const m = r.exec(text)
            if (m) return m[0]
        }
        return null
    }
}

// Genres whose names count in product titles
const BRAND_GENRES = /** @type {Genre[]} */ (["electronics", "pc", "shopping"])

// Each spelling's text and companies, by its group (a genre or "shop") and lowercase form
/** @type {Map<string, { name: string; companies: string[] }>} */
const NAMED = new Map()
for (const [group, names, company] of [
    ...COMPANIES.flatMap((c) =>
        GENRES.map((g) => /** @type {const} */ ([g, c[g] ?? [], c.company])),
    ),
    ...SHOP_BRANDS.map((b) => /** @type {const} */ (["shop", b.names, b.brand])),
]) {
    for (const name of names.map(spellingText)) {
        const key = `${group}:${name.toLowerCase()}`
        const entry = NAMED.get(key) ?? NAMED.set(key, { name, companies: [] }).get(key)
        if (!entry?.companies.includes(company)) entry?.companies.push(company)
    }
}

/**
 * The reason for a spelling matched in some groups, with every company that lists it there.
 *
 * @param {"name" | "brand"} rule
 * @param {string} hit
 * @param {string[]} groups
 * @returns {Hit}
 */
function named(rule, hit, groups) {
    const found = groups.flatMap((g) => NAMED.get(`${g}:${hit.toLowerCase()}`) ?? [])
    const companies = [...new Set(found.flatMap((f) => f.companies))]
    return { rule, hit: found[0]?.name ?? hit, company: companies.join(", ") || undefined }
}

/**
 * The checks for names, without the ones turned off (lowercase spelling texts): a second sign for
 * any weak name (a word for China or a name that counts alone), product titles, and per genre the
 * names that count alone, all the weak names, each company's weak names with its own signs, and all
 * those signs.
 *
 * @param {Set<string>} off
 */
function nameChecks(off) {
    const on = (/** @type {Spelling[]} */ list) =>
        list.filter((s) => !off.has(spellingText(s).toLowerCase()))

    /**
     * The spellings of a company in a genre, weak ones or the others.
     *
     * @param {Company} c
     * @param {Genre} genre
     * @param {boolean} weak
     */
    const spellings = (c, genre, weak) =>
        on((c[genre] ?? []).filter((s) => weak === Boolean(typeof s !== "string" && s.weak)))
    const all = (/** @type {Genre} */ g, /** @type {boolean} */ weak) =>
        COMPANIES.flatMap((c) => spellings(c, g, weak))

    const genres = Object.fromEntries(
        GENRES.map((g) => {
            const backed = COMPANIES.filter((c) => spellings(c, g, true).length)
            return [
                g,
                {
                    strong: matcher(all(g, false)),
                    weak: matcher(all(g, true)),
                    backed: backed.map((c) => ({
                        name: matcher(spellings(c, g, true)),
                        sign: matcher(c.signs ?? []),
                    })),
                    signs: matcher(backed.flatMap((c) => c.signs ?? [])),
                },
            ]
        }),
    )
    return {
        sign: matcher([...CHINA, ...GENRES.flatMap((g) => all(g, false))]),
        brand: matcher([
            ...BRAND_GENRES.flatMap((g) => [...all(g, false), ...all(g, true)]),
            ...on(SHOP_BRANDS.flatMap((b) => b.names)),
        ]),
        genres: /** @type {Record<Genre, (typeof genres)[string]>} */ (genres),
    }
}

let NAMES = nameChecks(new Set())

// The names turned off that the checks were built without
let namesOff = ""

/**
 * Leaves the names turned off in the settings out of the checks.
 *
 * @param {Record<string, boolean>} off
 */
function useNames(off) {
    const names = Object.keys(off).filter((k) => off[k])
    if (names.sort().join("\n") === namesOff) return
    namesOff = names.join("\n")
    NAMES = nameChecks(new Set(names))
}

/**
 * Why text names something China-linked in one of the genres, or null; a weak name needs a second
 * sign in the same text.
 *
 * @param {string} text
 * @param {Genre[]} genres
 */
function isName(text, genres) {
    for (const g of genres) {
        const { strong, weak, backed } = NAMES.genres[g]
        const hit = strong(text)
        if (hit) return named("name", hit, [g])
        if (!weak(text)) continue
        for (const b of backed) {
            const name = b.name(text)
            if (name && (NAMES.sign(text) || b.sign(text))) return named("name", name, [g])
        }
    }
    return null
}

/**
 * A cheap check before a whole block is judged: whether a piece of text has any name of the genres,
 * weak ones too, or a sign for them, as a page can add either part later.
 *
 * @param {string} text
 * @param {Genre[]} genres
 */
function mayName(text, genres) {
    const tests = genres.map((g) => NAMES.genres[g])
    return (
        tests.some((t) => t.strong(text) || t.weak(text)) ||
        tests.some((t) => t.backed.length > 0 && Boolean(NAMES.sign(text) || t.signs(text)))
    )
}

/**
 * Why a product title names a China-based brand or shop, or null; weak names count here.
 *
 * @param {string} title
 */
function isBrand(title) {
    const hit = NAMES.brand(title)
    return hit ? named("brand", hit, [...BRAND_GENRES, "shop"]) : null
}

/**
 * A studio name in a comparable form: lowercase words with no punctuation or legal ending.
 *
 * @param {string} name
 */
function studioKey(name) {
    return name
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .replace(/\b(?:pte|ltd|co|inc|llc|limited|ag)\b/g, "")
        .replace(/\s+/g, " ")
        .trim()
}

// Each studio's company, by its comparable name
const STUDIOS = new Map(
    COMPANIES.flatMap((c) => (c.studios ?? []).map((s) => [studioKey(s), c.company])),
)

/**
 * Why a game is by a China-based studio, by its developer and publisher names, or null.
 *
 * @param {string[]} names
 * @returns {Hit | null}
 */
function isStudio(names) {
    const hit = names.find((n) => STUDIOS.has(studioKey(n)))
    return hit ? { rule: "studio", hit, company: STUDIOS.get(studioKey(hit)) } : null
}

// China's top-level domains (cn, 中国 and 中國), whose every host counts
const CN_TLDS = ["cn", "xn--fiqs8s", "xn--fiqz9s"]

const BLOCKED_DOMAINS = new Set([...CN_TLDS, ...COMPANIES.flatMap((c) => c.domains ?? [])])

/**
 * Whether a host is under a China top-level domain, or is a listed site or under one.
 *
 * @param {string} host
 */
function isBlockedHost(host) {
    return withParents(host).some((h) => BLOCKED_DOMAINS.has(h))
}
