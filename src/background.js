;(() => {
    const api = /** @type {typeof chrome} */ (Reflect.get(globalThis, "browser") ?? chrome)

    api.runtime.onInstalled.addListener((details) => {
        // DEBUG only: Toolbar icon context menu (desktop only)
        api.contextMenus?.create({
            id: "copy",
            title: "Copy Unblocked Text",
            contexts: ["action"],
        })
        api.contextMenus?.create({
            id: "debug",
            type: "checkbox",
            checked: false,
            title: "Highlight Blocked",
            contexts: ["action"],
        })
        api.contextMenus?.create({
            id: "badge",
            type: "checkbox",
            checked: true,
            title: "Show Badge Count",
            contexts: ["action"],
        })
        api.storage.local.set({ debug: false, badge: true })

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
