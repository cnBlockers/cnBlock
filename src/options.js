;(async () => {
    const on = /** @type {HTMLInputElement} */ (document.getElementById("on"))
    const mode = /** @type {HTMLFieldSetElement} */ (document.getElementById("mode"))
    const rules = /** @type {NodeListOf<HTMLInputElement>} */ (
        document.querySelectorAll("[data-rule]")
    )
    const traditional = /** @type {HTMLInputElement} */ (document.getElementById("traditional"))
    const form = /** @type {HTMLFormElement} */ (document.getElementById("off"))
    const box = /** @type {HTMLTextAreaElement} */ (form.querySelector("textarea"))
    const status = /** @type {HTMLOutputElement} */ (form.querySelector("output"))
    const saveButton = /** @type {HTMLButtonElement} */ (form.querySelector("button"))

    const settings = await loadSettings()

    /** Localized text for a key in `_locales`. */
    const t = (/** @type {string} */ key, /** @type {string} */ sub = "") =>
        api.i18n.getMessage(key, sub)

    /** @param {HTMLInputElement} check */
    const ruleOf = (check) => /** @type {keyof Rules} */ (check.dataset.rule)

    /** The sites turned off, sorted. */
    const offSites = () =>
        Object.keys(settings.sites)
            .filter((h) => !settings.sites[h])
            .sort()

    function render() {
        on.checked = settings.on
        for (const r of mode.querySelectorAll("input")) r.checked = r.value === settings.mode
        for (const check of rules) check.checked = settings.rules[ruleOf(check)]
        traditional.checked = settings.traditional
        traditional.disabled = !settings.rules.text

        // Edits not saved yet stay, since the default value only fills a box not edited
        box.defaultValue = offSites().join("\n")
        updateSave()
    }

    /** Lets Save be clicked only when the box has changes and every line is good. */
    function updateSave() {
        saveButton.disabled = box.value === box.defaultValue || !box.validity.valid
    }

    function save() {
        api.storage.local.set({ settings })
        render()
    }

    /**
     * The host of a line, which takes a host or a URL; "" for a blank line, null if bad.
     * @param {string} line
     */
    function hostOf(line) {
        const v = line.trim()
        if (!v) return ""

        // The parser lets through empty labels (a..b), and Chromium keeps a space as %20
        const host = siteOf(v.includes("://") ? v : `https://${v}`)
        return host && !host.includes("%") && !host.split(".").includes("") ? host : null
    }

    /** Checks every line and shows the first error next to Save; true if all are good. */
    function checkSites() {
        const bad = box.value.split("\n").findIndex((l) => hostOf(l) === null)
        box.setCustomValidity(bad < 0 ? "" : t("optBadSite", String(bad + 1)))
        status.textContent = box.validationMessage
        updateSave()
        return bad < 0
    }

    /**
     * Replaces the sites turned off with the lines in the box, if all are good.
     * @param {Event} e
     */
    function saveSites(e) {
        e.preventDefault()
        if (!checkSites()) return

        for (const h of offSites()) delete settings.sites[h]
        for (const h of box.value.split("\n").flatMap((l) => hostOf(l) || [])) {
            settings.sites[h] = false
        }

        // Reset first, so the render after saving fills the box with the saved list
        form.reset()
        save()

        // Reset clears the status too, and the next edit clears this
        status.textContent = t("optSaved")
    }

    /** Sets up the page: its text, its events and the first render. */
    function main() {
        document.documentElement.lang = api.i18n.getUILanguage()
        document.title = t("optTitle")
        for (const e of document.querySelectorAll("[data-i18n]")) {
            e.textContent = t(/** @type {string} */ (e.getAttribute("data-i18n")))
        }
        box.placeholder = t("optSitePlaceholder")

        on.addEventListener("change", () => {
            settings.on = on.checked
            save()
        })

        mode.addEventListener("change", (e) => {
            settings.mode = /** @type {Mode} */ (/** @type {HTMLInputElement} */ (e.target).value)
            save()
        })

        for (const check of rules) {
            check.addEventListener("change", () => {
                settings.rules[ruleOf(check)] = check.checked
                save()
            })
        }

        traditional.addEventListener("change", () => {
            settings.traditional = traditional.checked
            save()
        })

        box.addEventListener("input", checkSites)
        form.addEventListener("submit", saveSites)

        // The popup changes settings too; use the full new value, as a read may be stale
        api.storage.onChanged.addListener((changes, area) => {
            const next = changes.settings?.newValue
            if (area !== "local" || !next) return
            Object.assign(settings, next)
            render()
        })

        render()
    }

    main()
})()
