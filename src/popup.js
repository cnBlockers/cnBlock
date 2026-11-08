;(async () => {
    const host = /** @type {HTMLDivElement} */ (document.getElementById("host"))
    const on = /** @type {HTMLButtonElement} */ (document.getElementById("on"))
    const kiji = /** @type {HTMLImageElement} */ (document.getElementById("kiji"))
    const modes = /** @type {HTMLFieldSetElement} */ (document.getElementById("modes"))
    const status = /** @type {HTMLDivElement} */ (document.getElementById("status"))

    const [tab] = await api.tabs.query({ active: true, currentWindow: true })
    const url = URL.parse(tab?.url ?? "")
    const key = url && /^https?:$/.test(url.protocol) ? url.hostname.replace(/^www\./, "") : null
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
        on.title = on.ariaLabel = t(hiding ? "tipTurnOff" : "tipTurnOn")
        kiji.src = `icons/popup-${hiding ? "on" : "off"}.svg`
        status.textContent = t(!key ? "statusUnavailable" : hiding ? "statusOn" : "statusOff")
    }

    on.addEventListener("click", () => {
        if (!key) return
        settings.sites[key] = !siteOn(settings, key)
        api.storage.local.set({ settings })
        render()
    })

    modes.addEventListener("click", (e) => {
        const { mode, default: def } = /** @type {HTMLElement} */ (e.target).dataset
        if (def) settings.mode = /** @type {Mode} */ (def)
        else if (key && mode) {
            // Clicking the site's own mode again drops it, so the default applies
            const saved = modeHost(settings, key)
            if (saved !== undefined && mode === settings.modes[saved]) delete settings.modes[saved]
            else settings.modes[key] = /** @type {Mode} */ (mode)
        } else return
        api.storage.local.set({ settings })
        render()
    })

    render()
})()
