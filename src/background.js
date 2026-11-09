// The Chrome service worker loads the shared scripts itself; Firefox lists them in the manifest
Reflect.get(globalThis, "importScripts")?.("shared.js", "domains.js")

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

    api.runtime.onInstalled.addListener(async (details) => {
        syncRules()

        // Check items follow the saved flags, so an update keeps the user's choice
        const flags = await api.storage.local.get(["debug", "badge"])

        // DEBUG only: Toolbar icon context menu (desktop only); release builds lack the copy
        if (api.runtime.getManifest().permissions?.includes("clipboardWrite")) {
            api.contextMenus?.create({
                id: "copy",
                title: api.i18n.getMessage("menuCopy"),
                contexts: ["action"],
            })
        }
        api.contextMenus?.create({
            id: "debug",
            type: "checkbox",
            checked: Boolean(flags.debug),
            title: api.i18n.getMessage("menuHighlight"),
            contexts: ["action"],
        })
        api.contextMenus?.create({
            id: "badge",
            type: "checkbox",
            checked: Boolean(flags.badge ?? true),
            title: api.i18n.getMessage("menuBadge"),
            contexts: ["action"],
        })

        // DEBUG only: hard reload tabs to run the content script
        if (Reflect.get(details, "temporary")) {
            api.tabs.query({}).then((tabs) => {
                tabs.forEach((t) => t.id && api.tabs.reload(t.id, { bypassCache: true }))
            })
        }
    })

    api.contextMenus?.onClicked.addListener((info, tab) => {
        if (info.menuItemId === "debug") api.storage.local.set({ debug: Boolean(info.checked) })
        else if (info.menuItemId === "badge")
            api.storage.local.set({ badge: Boolean(info.checked) })
        else if (tab?.id !== undefined) api.tabs.sendMessage(tab.id, { copy: true }).catch(() => {})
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
