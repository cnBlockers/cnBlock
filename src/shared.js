/** @typedef {"hide" | "blur" | "empty" | "outline"} Mode */
/** @typedef {{ sites: Record<string, boolean>, modes: Record<string, Mode>, mode: Mode }} Settings */

const api = /** @type {typeof chrome} */ (Reflect.get(globalThis, "browser") ?? chrome)

/**
 * A host and its parent domains, e.g. a.b.com -> a.b.com, b.com, com.
 * @param {string} host
 */
function withParents(host) {
    return host.split(".").map((_, i, p) => p.slice(i).join("."))
}

/** @type {Settings} */
const DEFAULTS = { sites: {}, modes: {}, mode: "hide" }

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
 * The host or parent domain that holds the saved mode for a host, if any.
 * @param {Settings} settings
 * @param {string} host
 */
function modeHost(settings, host) {
    return withParents(host).find((h) => Object.hasOwn(settings.modes, h))
}

/**
 * How to treat Chinese on a host; the nearest saved entry wins, the default mode if none.
 * @param {Settings} settings
 * @param {string} host
 * @returns {Mode}
 */
function siteMode(settings, host) {
    const hit = modeHost(settings, host)
    return hit === undefined ? settings.mode : settings.modes[hit]
}
