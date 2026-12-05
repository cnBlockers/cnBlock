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
 * the names of China-linked products to hide (a master switch and the genres under it), and whether
 * the toolbar icon shows the hidden count.
 *
 * @typedef {{
 *     on: boolean
 *     sites: Record<string, boolean>
 *     modes: Record<string, Mode>
 *     mode: Mode
 *     traditional: boolean
 *     rules: Rules
 *     lookups: Record<Lookup, boolean>
 *     names: { on: boolean; genres: Genres }
 *     badge: boolean
 * }} Settings
 */

// The userscript shim stands in for the extension API, ahead of a manager's own `browser`
const api = /** @type {typeof chrome} */ (
    typeof chrome !== "undefined" && chrome.runtime?.id === "userscript"
        ? chrome
        : (Reflect.get(globalThis, "browser") ?? chrome)
)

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
    names: {
        on: false,
        genres: {
            electronics: true,
            pc: true,
            games: true,
            ai: true,
            social: true,
            shopping: true,
            companies: true,
        },
    },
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
        names: {
            ...fresh.names,
            ...settings?.names,
            genres: { ...fresh.names.genres, ...settings?.names?.genres },
        },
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
 * Turns hiding on or off for one site; the master switch stays as it is.
 *
 * @param {Settings} settings
 * @param {string} host
 */
function toggleSite(settings, host) {
    if (siteOn({ ...settings, on: true }, host)) {
        settings.sites[host] = false
        return
    }
    delete settings.sites[host]

    // Under a turned-off parent, a mode line keeps the site on
    if (!siteOn({ ...settings, on: true }, host)) settings.modes[host] = siteMode(settings, host)
}

/**
 * Whether the page is on one of the hosts; a site script stops at once on other pages, since a
 * userscript loads all of them everywhere.
 *
 * @param {...string} hosts
 */
const onHost = (...hosts) => hosts.includes(location.hostname)
