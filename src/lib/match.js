// Checks built from the company table: sites, names in text, product titles and studios.

/**
 * A check for spellings in text.
 *
 * @param {Spelling[]} spellings
 * @returns {(text: string) => boolean}
 */
function matcher(spellings) {
    /** @type {string[]} */
    const words = []
    /** @type {string[]} */
    const any = []
    /** @type {string[]} */
    const caps = []
    for (const s of spellings) {
        const name = typeof s === "string" ? s : s.name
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
    return (text) => tests.some((r) => r.test(text))
}

/**
 * The spellings of a company in a genre, weak ones or the others.
 *
 * @param {Company} c
 * @param {Genre} genre
 * @param {boolean} weak
 */
function spellings(c, genre, weak) {
    return (c[genre] ?? []).filter((s) => weak === Boolean(typeof s !== "string" && s.weak))
}

/**
 * The spellings of all companies in a genre, weak ones or the others.
 *
 * @param {Genre} genre
 * @param {boolean} weak
 */
function allSpellings(genre, weak) {
    return COMPANIES.flatMap((c) => spellings(c, genre, weak))
}

// A second sign for any weak name: a word for China or a name that counts alone
const SIGN_TEST = matcher([...CHINA, ...GENRES.flatMap((g) => allSpellings(g, false))])

// Per genre: the names that count alone, all the weak names, each company's weak names
// with its own signs, and all those signs
const NAME_TESTS = Object.fromEntries(
    GENRES.map((g) => {
        const backed = COMPANIES.filter((c) => spellings(c, g, true).length)
        return [
            g,
            {
                strong: matcher(allSpellings(g, false)),
                weak: matcher(allSpellings(g, true)),
                backed: backed.map((c) => ({
                    name: matcher(spellings(c, g, true)),
                    sign: matcher(c.signs ?? []),
                })),
                signs: matcher(backed.flatMap((c) => c.signs ?? [])),
            },
        ]
    }),
)

/**
 * Whether text names something China-linked in one of the genres; a weak name needs a second sign
 * in the same text.
 *
 * @param {string} text
 * @param {Genre[]} genres
 */
function isName(text, genres) {
    return genres.some((g) => {
        const { strong, weak, backed } = NAME_TESTS[g]
        if (strong(text)) return true
        if (!weak(text)) return false
        return backed.some((b) => b.name(text) && (SIGN_TEST(text) || b.sign(text)))
    })
}

/**
 * A cheap check before a whole block is judged: whether a piece of text has any name of the genres,
 * weak ones too, or a sign for them, as a page can add either part later.
 *
 * @param {string} text
 * @param {Genre[]} genres
 */
function mayName(text, genres) {
    const tests = genres.map((g) => NAME_TESTS[g])
    return (
        tests.some((t) => t.strong(text) || t.weak(text)) ||
        tests.some((t) => t.backed.length > 0 && (SIGN_TEST(text) || t.signs(text)))
    )
}

const BRAND_TEST = matcher([
    .../** @type {Genre[]} */ (["electronics", "pc", "shopping"]).flatMap((g) => [
        ...allSpellings(g, false),
        ...allSpellings(g, true),
    ]),
    ...SHOP_BRANDS.flatMap((b) => b.names),
])

/**
 * Whether a product title names a China-based brand or shop; weak names count here.
 *
 * @param {string} title
 */
function isBrand(title) {
    return BRAND_TEST(title)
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

const STUDIO_KEYS = new Set(COMPANIES.flatMap((c) => c.studios ?? []).map(studioKey))

/**
 * Whether any developer or publisher name is a China-based studio.
 *
 * @param {string[]} names
 */
function isStudio(names) {
    return names.some((n) => STUDIO_KEYS.has(studioKey(n)))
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
