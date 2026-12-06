// The Chrome service worker loads the shared scripts itself; Firefox lists them in the manifest
Reflect.get(globalThis, "importScripts")?.(
    "lib/shared.js",
    "lib/companies.js",
    "lib/shop-brands.js",
    "lib/match.js",
)

;(() => {
    const TYPES = /** @type {chrome.declarativeNetRequest.ResourceType[]} */ ([
        "main_frame",
        "sub_frame",
    ])

    /** Block pages of blocked sites; none if cnBlock or the domain rule is off. */
    async function syncRules() {
        const { on, rules: pick } = await loadSettings()

        /** @type {chrome.declarativeNetRequest.Rule[]} */
        const rules = [
            {
                id: 1,
                action: { type: "block" },
                condition: { requestDomains: [...BLOCKED_DOMAINS], resourceTypes: TYPES },
            },
        ]
        const live = on && pick.domains ? rules : []

        const old = await api.declarativeNetRequest.getDynamicRules()
        await api.declarativeNetRequest
            .updateDynamicRules({ removeRuleIds: old.map((r) => r.id), addRules: live })
            .catch((e) => console.error("[cnBlock] rules failed:", e, live))
    }

    // Saves and rule updates run one at a time, so none works from a stale read
    let queue = Promise.resolve()
    const enqueue = (/** @type {() => Promise<void>} */ fn) => {
        queue = queue.then(fn).catch((e) => console.error("[cnBlock] background task failed:", e))
    }

    /**
     * Saves the changes a page made to its settings.
     *
     * @param {Patch} patch
     */
    async function save(patch) {
        const settings = await loadSettings()
        applyPatch(settings, patch)
        await api.storage.local.set({ settings })
    }

    api.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes.settings) enqueue(syncRules)
    })

    /**
     * Turns old "on" entries into mode lines where a turned-off parent needs one, and old genres
     * turned off into their names turned off.
     */
    async function migrate() {
        const settings = await loadSettings()
        const old = Object.keys(settings.sites).filter((h) => settings.sites[h])
        const genres = /** @type {Partial<Record<Genre, boolean>> | undefined} */ (
            Reflect.get(settings.names, "genres")
        )
        if (!old.length && !genres) return

        for (const h of old) delete settings.sites[h]
        for (const h of old) {
            if (!siteOn({ ...settings, on: true }, h)) settings.modes[h] ??= siteMode(settings, h)
        }

        for (const g of GENRES.filter((g) => genres?.[g] === false)) {
            for (const s of COMPANIES.flatMap((c) => c[g] ?? [])) {
                settings.names.off[spellingText(s).toLowerCase()] = true
            }
        }
        Reflect.deleteProperty(settings.names, "genres")
        await api.storage.local.set({ settings })
    }

    api.runtime.onInstalled.addListener((details) => {
        enqueue(migrate)
        enqueue(syncRules)

        // DEBUG only: hard reload tabs to run the content script
        if (Reflect.get(details, "temporary")) {
            api.tabs.query({}).then((tabs) => {
                tabs.forEach((t) => t.id && api.tabs.reload(t.id, { bypassCache: true }))
            })
        }
    })

    // A page reports whether hiding is on there and how many items it hid:
    // show the off icon if not, and the count as the badge
    api.runtime.onMessage.addListener((msg, sender) => {
        // The popup and Options send their settings changes here
        if (msg.save) return enqueue(() => save(msg.save))
        const tabId = sender.tab?.id
        if (tabId === undefined) return
        const name = msg.on ? "icon" : "off"
        api.action.setIcon({
            tabId,
            path: {
                16: `icons/${name}-16.png`,
                32: `icons/${name}-32.png`,
                64: `icons/${name}-64.png`,
            },
        })
        const n = msg.count ?? 0
        api.action.setBadgeText({ tabId, text: n > 999 ? "999+" : n ? String(n) : "" })
    })
})()
