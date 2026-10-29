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

    function render() {
        const hiding = key !== null && siteOn(settings, key)
        host.textContent = key ?? "cBlock"
        modes.disabled = !key
        for (const b of modes.querySelectorAll("button")) {
            b.ariaPressed = String(key !== null && b.dataset.mode === siteMode(settings, key))
        }
        on.disabled = !key
        on.ariaPressed = String(hiding)
        kiji.src = `icons/popup-${hiding ? "on" : "off"}.svg`
        status.textContent = !key
            ? "Not available on this page"
            : hiding
              ? "cBlock is on"
              : "cBlock is off"
    }

    on.addEventListener("click", () => {
        if (!key) return
        settings.sites[key] = !siteOn(settings, key)
        api.storage.local.set({ settings })
        render()
    })

    modes.addEventListener("click", (e) => {
        const mode = /** @type {HTMLElement} */ (e.target).dataset?.mode
        if (!key || !mode) return
        settings.modes[key] = /** @type {Mode} */ (mode)
        api.storage.local.set({ settings })
        render()
    })

    render()
})()
