/** @typedef {"hide" | "blur" | "empty" | "outline"} Mode */
/** @typedef {{ sites: Record<string, boolean>, modes: Record<string, Mode> }} Settings */

const api = /** @type {typeof chrome} */ (Reflect.get(globalThis, "browser") ?? chrome)

/**
 * A host and its parent domains, e.g. a.b.com -> a.b.com, b.com, com.
 * @param {string} host
 */
function withParents(host) {
    return host.split(".").map((_, i, p) => p.slice(i).join("."))
}

/** @type {Settings} */
const DEFAULTS = { sites: {}, modes: {} }

/** Loads saved settings, filled with defaults. */
async function loadSettings() {
    const { settings } = /** @type {{ settings?: Partial<Settings> }} */ (
        await api.storage.local.get("settings")
    )
    return { ...DEFAULTS, ...settings }
}

/**
 * Whether hiding is on for a host; the nearest saved entry wins, on if none.
 * @param {Settings} settings
 * @param {string} host
 */
function siteOn(settings, host) {
    const hit = withParents(host).find((h) => Object.hasOwn(settings.sites, h))
    return hit === undefined || settings.sites[hit]
}

/**
 * How to treat Chinese on a host; the nearest saved entry wins, hide if none.
 * @param {Settings} settings
 * @param {string} host
 * @returns {Mode}
 */
function siteMode(settings, host) {
    const hit = withParents(host).find((h) => Object.hasOwn(settings.modes, h))
    return hit === undefined ? "hide" : settings.modes[hit]
}
