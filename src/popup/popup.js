;(async () => {
    const host = /** @type {HTMLDivElement} */ (document.getElementById("host"))
    const on = /** @type {HTMLButtonElement} */ (document.getElementById("on"))
    const kiji = /** @type {HTMLImageElement} */ (document.getElementById("kiji"))
    const modes = /** @type {HTMLFieldSetElement} */ (document.getElementById("modes"))
    const status = /** @type {HTMLDivElement} */ (document.getElementById("status"))
    const options = /** @type {HTMLButtonElement} */ (document.getElementById("options"))

    const [tab] = await api.tabs.query({ active: true, currentWindow: true })
    const key = siteOf(tab?.url)
    const settings = await loadSettings()

    /** Localized text for a key in `_locales`. */
    const t = (/** @type {string} */ key, /** @type {string} */ sub = "") =>
        api.i18n.getMessage(key, sub)
    const cap = (/** @type {string} */ s) => s[0].toUpperCase() + s.slice(1)

    document.documentElement.lang = api.i18n.getUILanguage()
    for (const b of modes.querySelectorAll("button")) {
        if (!b.dataset.mode) continue
        b.textContent = t(`mode${cap(/** @type {string} */ (b.dataset.mode))}`)
    }
    options.textContent = t("options")

    function render() {
        const hiding = key !== null && siteOn(settings, key)
        host.textContent = key ?? "cBlock"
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
        on.ariaPressed = String(hiding)
        on.title = on.ariaLabel = t(
            !settings.on ? "tipTurnOnAll" : hiding ? "tipTurnOff" : "tipTurnOn",
        )
        kiji.src = `../icons/popup-${hiding ? "on" : "off"}.svg`
        const state = !key ? "Unavailable" : !settings.on ? "AllOff" : hiding ? "On" : "Off"
        status.textContent = t(`status${state}`)
    }

    // While off on all sites, the button turns cBlock back on everywhere
    on.addEventListener("click", () => {
        if (!key) return
        if (!settings.on) settings.on = true
        else if (siteOn(settings, key)) settings.sites[key] = false
        else {
            delete settings.sites[key]

            // Under a turned-off parent, a mode line keeps the site on
            if (!siteOn(settings, key)) settings.modes[key] = siteMode(settings, key)
        }
        api.storage.local.set({ settings })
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
        api.storage.local.set({ settings })
        render()
    })

    render()
})()
