// What the popup and the network rule do in the extension, done by a menu and a page swap.
// It loads last, once the scripts of src have set everything up.

;(async () => {
    const host = siteOf(location.href)
    const MODES = /** @type {Mode[]} */ (["hide", "blur", "mark", "empty"])
    const { settings, save, reload } = await pageSettings()

    // A blocked site gets no network rule here, so its page is stopped and cleared
    if (settings.on && settings.rules.domains && isBlockedHost(location.hostname)) {
        window.stop()
        const body = Object.assign(document.createElement("body"), {
            textContent: `cnBlock blocked ${location.hostname}`,
        })
        document.documentElement.replaceChildren(body)
    }

    /** Adds a menu entry that reads the saved settings, changes them and saves. */
    function command(/** @type {string} */ name, /** @type {() => void} */ change) {
        // Userscripts (Safari) has no menu
        if (typeof GM_registerMenuCommand !== "function") return
        GM_registerMenuCommand(name, async () => {
            await reload()
            change()
            save()
        })
    }

    command("cnBlock: all sites on/off", () => (settings.on = !settings.on))

    if (host) {
        command("cnBlock: this site on/off", () => toggleSite(settings, host))
        command("cnBlock: this site mode", () => {
            const next = MODES.indexOf(siteMode(settings, host)) + 1
            settings.modes[host] = MODES[next % MODES.length]
        })
    }

    // Everything else (lookups, rules, names, Traditional Chinese, badge) is edited as JSON
    command("cnBlock: edit settings", () => {
        const text = prompt("cnBlock settings (JSON)", JSON.stringify(settings))
        if (!text) return
        try {
            const edited = JSON.parse(text)
            for (const key of Object.keys(settings)) delete settings[key]
            Object.assign(settings, edited)
        } catch (e) {
            alert(`cnBlock: not saved, ${e}`)
        }
    })
})()
