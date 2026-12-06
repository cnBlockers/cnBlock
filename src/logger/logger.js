;(async () => {
    const tabId = Number(new URLSearchParams(location.search).get("tab"))
    const head = /** @type {HTMLElement} */ (document.querySelector("h1"))
    const host = /** @type {HTMLElement} */ (document.getElementById("host"))
    const note = /** @type {HTMLElement} */ (document.getElementById("note"))
    const list = /** @type {HTMLUListElement} */ (document.querySelector("ul"))
    const none = /** @type {HTMLElement} */ (document.querySelector("p"))
    const { settings, save, reload } = await pageSettings()

    /** Localized text for a key in `_locales`. */
    const t = (/** @type {string} */ key, /** @type {string} */ sub = "") =>
        api.i18n.getMessage(key, sub)

    document.documentElement.lang = api.i18n.getUILanguage()
    none.textContent = t("loggerNone")
    note.textContent = t("loggerNote")

    /** @typedef {{ why: Why | null; text: string }} Hidden */

    /** @type {chrome.runtime.Port | undefined} */
    let port

    /**
     * A list row: hover or focus to outline the item on the page, click to also scroll to it. The
     * reason sits over the row, so its value can link to the page that shows it; names get an Allow
     * button.
     *
     * @param {Hidden} item
     * @param {number} i
     */
    function row({ why, text }, i) {
        const li = document.createElement("li")
        const reason = document.createElement("div")
        const label = document.createElement("b")
        label.textContent = why?.reason ?? t("whyUnknown")
        reason.className = "why"
        reason.append(label)
        if (why?.value) {
            const value = document.createElement(why.link ? "a" : "span")
            value.textContent = why.value
            if (value instanceof HTMLAnchorElement && why.link) {
                value.href = why.link
                value.target = "_blank"
            }
            reason.append(": ", value)
        }

        const peek = document.createElement("button")
        const line = document.createElement("span")
        peek.type = "button"
        peek.className = "peek"
        peek.title = t("hiddenPeek")
        line.textContent = text
        peek.append(line)
        peek.addEventListener("click", () => {
            port?.postMessage({ peek: i })
            api.tabs.update(tabId, { active: true })
        })
        for (const type of ["mouseenter", "focus"])
            peek.addEventListener(type, () => port?.postMessage({ hover: i }))
        for (const type of ["mouseleave", "blur"])
            peek.addEventListener(type, () => port?.postMessage({ leave: true }))
        li.append(peek, reason)

        const name = why?.allow
        if (name) {
            const allow = document.createElement("button")
            allow.type = "button"
            allow.className = "allow"
            allow.textContent = t("allowName")
            allow.title = t("allowNameTip", name)

            // Settings may have changed since the window opened
            allow.addEventListener("click", async () => {
                await reload()
                settings.names.off[name.toLowerCase()] = true
                save()
            })
            li.append(allow)
        }
        return li
    }

    /**
     * Shows the tab's list, or a note when the tab has none.
     *
     * @param {{ host: string | null; items: Hidden[] } | null} data
     */
    function render(data) {
        const items = data?.items ?? []
        head.textContent = t("hiddenList", String(items.length))
        host.textContent = data?.host ?? ""
        document.title = data?.host ? `cnBlock – ${data.host}` : "cnBlock"

        // Rows going away get no mouseleave or blur
        if (list.querySelector(".peek:is(:hover, :focus)")) port?.postMessage({ leave: true })
        list.replaceChildren(...items.map(row))
        list.hidden = !data
        none.hidden = !!data
        note.hidden = !items.length
    }

    function connect() {
        port = api.tabs.connect(tabId, { name: "hidden", frameId: 0 })
        port.onMessage.addListener(render)
        port.onDisconnect.addListener(() => {
            void api.runtime.lastError
            port = undefined
            render(null)
        })
    }

    // Connect again when the tab loads a page, as its script goes with the old one
    api.tabs.onUpdated.addListener((id, change) => {
        if (id === tabId && change.status && !port) connect()
    })

    // Save the window's place and size for next time
    addEventListener("pagehide", () => {
        const bounds = { left: screenX, top: screenY, width: outerWidth, height: outerHeight }
        localStorage.setItem("logger.bounds", JSON.stringify(bounds))
    })

    connect()
})()
