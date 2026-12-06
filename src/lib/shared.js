/** @typedef {"hide" | "blur" | "mark" | "empty"} Mode */
/**
 * What to hide or block: Chinese text, and pages of and links to China-linked sites.
 *
 * @typedef {{ text: boolean; domains: boolean; links: boolean }} Rules
 */

// Sites a site script may ask about items on the page; each has its own switch
const LOOKUPS = /** @type {const} */ (["amazon", "steam", "x", "pixiv"])

/** @typedef {(typeof LOOKUPS)[number]} Lookup */

/**
 * Saved settings: on for all sites, the sites turned off (`sites`, always false), the modes of
 * single sites, the default mode, whether Traditional Chinese shows, the rules, the site lookups,
 * the names of China-linked products to hide (a master switch and the names turned off, by
 * lowercase spelling text), and whether the toolbar icon shows the hidden count.
 *
 * @typedef {{
 *     on: boolean
 *     sites: Record<string, boolean>
 *     modes: Record<string, Mode>
 *     mode: Mode
 *     traditional: boolean
 *     rules: Rules
 *     lookups: Record<Lookup, boolean>
 *     names: { on: boolean; off: Record<string, boolean> }
 *     badge: boolean
 * }} Settings
 */

/**
 * What a text or name check found: Chinese text (by zh lang, Chinese in Japanese text, Chinese-only
 * chars, a Chinese word, a full-width comma or rare kanji), or a listed name, shop brand or studio,
 * with the company of a name.
 *
 * @typedef {{
 *     rule: "lang" | "kana" | "chars" | "word" | "comma" | "rare" | "name" | "brand" | "studio"
 *     hit: string
 *     company?: string
 * }} Hit
 */

/**
 * Why an item is hidden, as the list window shows it: the reason and what set it off, in the UI
 * language, a page that shows the source, and the name that Allow turns off.
 *
 * @typedef {{ reason: string; value?: string; link?: string; allow?: string }} Why
 */

const api = /** @type {typeof chrome} */ (Reflect.get(globalThis, "browser") ?? chrome)

/**
 * A host and its parent domains, e.g. a.b.com -> a.b.com, b.com, com.
 *
 * @param {string} host
 */
function withParents(host) {
    return host.split(".").map((_, i, p) => p.slice(i).join("."))
}

/**
 * A function that runs fn on the next frame, once however often it is called before then.
 *
 * @param {() => void} fn
 */
function perFrame(fn) {
    let queued = false
    return () => {
        if (queued) return
        queued = true
        requestAnimationFrame(() => {
            queued = false
            fn()
        })
    }
}

/**
 * Runs fn once per frame while elements are added or removed on the page.
 *
 * @param {() => void} fn
 */
function onPageChange(fn) {
    new MutationObserver(perFrame(fn)).observe(document.documentElement, {
        childList: true,
        subtree: true,
    })
}

/** @type {Settings} */
const DEFAULTS = {
    on: true,
    sites: {},
    modes: {},
    mode: "blur",
    traditional: false,
    rules: { text: true, domains: true, links: true },
    // Off until asked for, since they send ids from the page to the site
    lookups: /** @type {Record<Lookup, boolean>} */ (
        Object.fromEntries(LOOKUPS.map((name) => [name, false]))
    ),
    // Off until asked for, since a name hides anything that mentions it
    names: { on: false, off: {} },
    badge: true,
}

/** Loads saved settings, filled with defaults, also for rules added later. */
async function loadSettings() {
    const { settings } = /** @type {{ settings?: Partial<Settings> }} */ (
        await api.storage.local.get("settings")
    )
    const fresh = structuredClone(DEFAULTS)
    return {
        ...fresh,
        ...settings,
        rules: { ...fresh.rules, ...settings?.rules },
        lookups: { ...fresh.lookups, ...settings?.lookups },
        names: { ...fresh.names, ...settings?.names },
    }
}

/**
 * Changes to settings, each a path and its new value; null drops the value.
 *
 * @typedef {[string[], unknown][]} Patch
 */

/**
 * The changes that turn settings `a` into `b`.
 *
 * @param {any} a
 * @param {any} b
 * @param {string[]} [path] Where `a` and `b` sit in the settings
 * @returns {Patch}
 */
function diff(a, b, path = []) {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => {
        const [x, y, at] = [a[k], b[k], [...path, k]]
        if (typeof x === "object" && typeof y === "object") return diff(x, y, at)
        return x === y ? [] : [/** @type {[string[], unknown]} */ ([at, y ?? null])]
    })
}

/**
 * Applies changes to settings.
 *
 * @param {Settings} settings
 * @param {Patch} patch
 */
function applyPatch(settings, patch) {
    for (const [path, value] of patch) {
        const name = /** @type {string} */ (path.at(-1))
        const parent = path.slice(0, -1).reduce((o, k) => o[k], /** @type {any} */ (settings))
        if (value === null) delete parent[name]
        else parent[name] = value
    }
}

/**
 * The settings of the popup or Options page, read once.
 *
 * `save` sends what changed since the last read or save to the background, the only writer, so
 * pages never undo each other's changes. `reload` reads them again.
 */
async function pageSettings() {
    const settings = await loadSettings()
    let saved = structuredClone(settings)

    function save() {
        const patch = diff(saved, settings)
        saved = structuredClone(settings)
        if (!patch.length) return
        api.runtime
            .sendMessage({ save: patch })
            .catch((e) => console.error("[cnBlock] saving settings failed:", e, patch))
    }

    async function reload() {
        Object.assign(settings, await loadSettings())
        saved = structuredClone(settings)
    }

    return { settings, save, reload }
}

/**
 * Whether hiding is on for a host: off on all sites when switched off, else the nearest host with a
 * saved entry (off or mode) wins, and a mode alone means on.
 *
 * @param {Settings} settings
 * @param {string} host
 */
function siteOn(settings, host) {
    const hit = withParents(host).find(
        (h) => Object.hasOwn(settings.sites, h) || Object.hasOwn(settings.modes, h),
    )
    return settings.on && (hit === undefined || settings.sites[hit] !== false)
}

// cnBlock's own pages, where it never hides anything
const OUR_PAGES = /^https:\/\/(cnblockers\.github\.io\/|github\.com\/cnblockers(\/|$))/i

/**
 * Whether a URL is one of cnBlock's own pages.
 *
 * @param {string} [href]
 */
const ourPage = (href = "") => OUR_PAGES.test(href)

/**
 * The site key of a URL, its host without "www.", or null for pages that are not web pages.
 *
 * @param {string} [href]
 */
function siteOf(href = "") {
    const url = URL.parse(href)
    return url && /^https?:$/.test(url.protocol) ? url.hostname.replace(/^www\./, "") : null
}

/**
 * The host or parent domain that holds the saved mode for a host, if any.
 *
 * @param {Settings} settings
 * @param {string} host
 */
function modeHost(settings, host) {
    return withParents(host).find((h) => Object.hasOwn(settings.modes, h))
}

/**
 * How to treat Chinese on a host; the nearest saved entry wins, the default mode if none.
 *
 * @param {Settings} settings
 * @param {string} host
 * @returns {Mode}
 */
function siteMode(settings, host) {
    const hit = modeHost(settings, host)
    return hit === undefined ? settings.mode : settings.modes[hit]
}

/**
 * A reason from its message key, with what set it off.
 *
 * @param {string} key
 * @param {string} [value]
 * @param {{ link?: string; allow?: string }} [more]
 * @returns {Why}
 */
function because(key, value, more = {}) {
    return { reason: api.i18n.getMessage(key), value, ...more }
}

/**
 * The reason for a text or name check's hit, like "Name: TikTok (ByteDance)"; names can be allowed.
 *
 * @param {Hit} hit
 */
function whyOf({ rule, hit, company }) {
    const named = company && company.toLowerCase() !== hit.toLowerCase()
    const value = named ? api.i18n.getMessage("whyWith", [hit, company]) : hit
    return because(`why_${rule}`, value, rule === "name" || rule === "brand" ? { allow: hit } : {})
}

/**
 * A country's name in the UI language, like "China" for CN.
 *
 * @param {string} code
 */
const countryName = (code) =>
    new Intl.DisplayNames([api.i18n.getUILanguage()], { type: "region" }).of(code) ?? code
