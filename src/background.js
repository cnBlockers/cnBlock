// The Chrome service worker loads the shared scripts itself; Firefox lists them in the manifest
Reflect.get(globalThis, "importScripts")?.("lib/shared.js", "lib/companies.js", "lib/match.js")

;(() => {
    const api = /** @type {typeof chrome} */ (Reflect.get(globalThis, "browser") ?? chrome)

    const TYPES = /** @type {chrome.declarativeNetRequest.ResourceType[]} */ ([
        "main_frame",
        "sub_frame",
    ])

    /** Block pages of blocked sites; none if cBlock or the domain rule is off. */
    async function syncRules() {
        const { on, rules: pick } = await loadSettings()

        /** @type {chrome.declarativeNetRequest.Rule[]} */
        const rules = [
            {
                id: 1,
                action: { type: "block" },
                condition: { requestDomains: [...BLOCKED_DOMAINS], resourceTypes: TYPES },
            },
            {
                id: 2,
                action: { type: "block" },
                condition: {
                    regexFilter: String.raw`^https?://[^/?#]*\.cn([:/?#]|$)`,
                    resourceTypes: TYPES,
                },
            },
        ]
        const live = on && pick.domains ? rules : []

        await api.declarativeNetRequest
            .updateDynamicRules({ removeRuleIds: [1, 2], addRules: live })
            .catch((e) => console.error("[cBlock] rules failed:", e, live))
    }

    api.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && changes.settings) syncRules()
    })

    api.runtime.onInstalled.addListener((details) => {
        syncRules()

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
