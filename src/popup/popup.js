;(async () => {
    const host = /** @type {HTMLDivElement} */ (document.getElementById("host"))
    const on = /** @type {HTMLButtonElement} */ (document.getElementById("on"))
    const kiji = /** @type {HTMLImageElement} */ (document.getElementById("kiji"))
    const modes = /** @type {HTMLFieldSetElement} */ (document.getElementById("modes"))
    const status = /** @type {HTMLDivElement} */ (document.getElementById("status"))
    const options = /** @type {HTMLButtonElement} */ (document.getElementById("options"))
    const version = /** @type {HTMLDivElement} */ (document.getElementById("version"))
    const logger = /** @type {HTMLButtonElement} */ (document.getElementById("logger"))
    const loggerCount = /** @type {HTMLElement} */ (logger.querySelector("span"))

    const [tab] = await api.tabs.query({ active: true, currentWindow: true })
    const key = ourPage(tab?.url) ? null : siteOf(tab?.url)
    // Read once: the popup closes when the user goes elsewhere to change settings
    const { settings, save } = await pageSettings()

    /** Localized text for a key in `_locales`. */
    const t = (/** @type {string} */ key, /** @type {string} */ sub = "") =>
        api.i18n.getMessage(key, sub)
    const cap = (/** @type {string} */ s) => s[0].toUpperCase() + s.slice(1)

    document.documentElement.lang = api.i18n.getUILanguage()
    for (const b of modes.querySelectorAll("button")) {
        if (!b.dataset.mode) continue
        b.textContent = t(`mode${cap(/** @type {string} */ (b.dataset.mode))}`)
    }
    options.title = options.ariaLabel = t("options")
    version.textContent = `v${api.runtime.getManifest().version}`

    /** Whether the site's own switch is on, whatever the master switch says. */
    const localOn = () => key !== null && siteOn({ ...settings, on: true }, key)

    function render() {
        const local = localOn()
        const hiding = settings.on && local
        host.textContent = key ?? "cnBlock"
        modes.disabled = !key
        const own = key !== null && modeHost(settings, key) !== undefined
        for (const b of modes.querySelectorAll("button")) {
            const { mode, default: def } = b.dataset
            const pressed = def
                ? def === settings.mode
                : key !== null && mode === siteMode(settings, key)
            b.ariaPressed = String(pressed)
            b.classList.toggle("soft", !def && !own)
            if (def) {
                b.title = pressed ? t("tipDefault") : t("tipSetDefault", t(`mode${cap(def)}`))
                b.ariaLabel = b.title
            } else if (pressed && own) b.title = t("tipReset")
            else b.title = t(`tip${cap(/** @type {string} */ (mode))}`)
        }
        on.disabled = !key
        on.ariaPressed = String(local)
        on.title = on.ariaLabel = `${t(local ? "tipTurnOff" : "tipTurnOn")}\n${t("tipMaster")}`
        kiji.src = `../icons/popup-${hiding ? "on" : "off"}.svg`
        const state = !key ? "Unavailable" : !settings.on ? "AllOff" : hiding ? "On" : "Off"
        status.textContent = t(`status${state}`)

        // Shrink the font of a long status to fit on one line
        status.style.fontSize = ""
        const scale = status.clientWidth / status.scrollWidth
        if (scale < 1) {
            const size = parseFloat(getComputedStyle(status).fontSize)
            status.style.fontSize = `${Math.floor(size * scale * 10) / 10}px`
        }
    }

    // Shift-click switches all sites; a plain click only this site, even while all are off
    on.addEventListener("click", (e) => {
        if (!key) return
        if (e.shiftKey) settings.on = !settings.on
        else if (localOn()) settings.sites[key] = false
        else {
            delete settings.sites[key]

            // Under a turned-off parent, a mode line keeps the site on
            if (!localOn()) settings.modes[key] = siteMode(settings, key)
        }
        save()
        render()
    })

    options.addEventListener("click", () => {
        api.runtime.openOptionsPage()
        window.close()
    })

    modes.addEventListener("click", (e) => {
        const { mode, default: def } = /** @type {HTMLElement} */ (e.target).dataset
        if (def) settings.mode = /** @type {Mode} */ (def)
        else if (key && mode) {
            // Clicking the site's own mode again drops it, so the default applies
            const saved = modeHost(settings, key)
            if (saved !== undefined && mode === settings.modes[saved]) {
                const all = { ...settings, on: true }
                const held = siteOn(all, key)
                const was = settings.modes[saved]
                delete settings.modes[saved]

                // A mode line that keeps the site on under a turned-off parent stays
                if (held && !siteOn(all, key)) settings.modes[saved] = was
            } else settings.modes[key] = /** @type {Mode} */ (mode)
        } else return
        save()
        render()
    })

    /** Shows how many items the page hid, and turns on the list button. */
    async function count() {
        if (!tab?.id || !key) return
        /** @type {number | undefined} */
        const n = await api.tabs
            .sendMessage(tab.id, { count: true }, { frameId: 0 })
            .catch(() => undefined)
        if (n === undefined) return
        loggerCount.textContent = n ? String(n) : ""
        logger.disabled = false
    }

    // Open the list window, or reuse an open one
    logger.title = t("loggerOpen")
    logger.addEventListener("click", async () => {
        const url = api.runtime.getURL(`logger/logger.html?tab=${tab?.id}`)

        // Firefox for Android has no windows
        if (!api.windows) return api.tabs.create({ url }).then(() => window.close())
        const open = (await api.runtime.getContexts({ contextTypes: ["TAB"] })).find((c) =>
            c.documentUrl?.startsWith(api.runtime.getURL("logger/")),
        )
        if (open) {
            await api.tabs.update(open.tabId, { url })
            await api.windows.update(open.windowId, { focused: true })
        } else {
            const bounds = JSON.parse(localStorage.getItem("logger.bounds") ?? "{}")
            const win = { url, type: /** @type {const} */ ("popup"), width: 420, height: 600 }

            // The saved place may be off screen
            await api.windows.create({ ...win, ...bounds }).catch(() => api.windows.create(win))
        }
        window.close()
    })

    render()
    count()
})()
