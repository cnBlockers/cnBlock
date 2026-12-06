;(async () => {
    const version = /** @type {HTMLElement} */ (document.getElementById("version"))
    const on = /** @type {HTMLInputElement} */ (document.getElementById("on"))
    const badge = /** @type {HTMLInputElement} */ (document.getElementById("badge"))
    const mode = /** @type {HTMLFieldSetElement} */ (document.getElementById("mode"))
    const rules = /** @type {NodeListOf<HTMLInputElement>} */ (
        document.querySelectorAll("[data-rule]")
    )
    const traditional = /** @type {HTMLInputElement} */ (document.getElementById("traditional"))
    const namesOn = /** @type {HTMLInputElement} */ (document.getElementById("namesOn"))
    const namesOff = /** @type {HTMLElement} */ (document.getElementById("namesOff"))

    const { settings, save: send, reload } = await pageSettings()

    // Every name in the list, so names allowed but since dropped from it are not counted
    const NAMES = new Set(
        [
            ...COMPANIES.flatMap((c) => GENRES.flatMap((g) => c[g] ?? [])),
            ...SHOP_BRANDS.flatMap((b) => b.names),
        ].map((s) => spellingText(s).toLowerCase()),
    )

    /** @type {Mode[]} */
    const MODES = ["hide", "blur", "mark", "empty"]

    /** Localized text for a key in `_locales`. */
    const t = (/** @type {string} */ key, /** @type {string} */ sub = "") =>
        api.i18n.getMessage(key, sub)

    /**
     * Sets an element's text; parts in backticks show in monospace.
     *
     * @param {Element} el
     * @param {string} text
     */
    function fill(el, text) {
        el.replaceChildren(
            ...text.split("`").map((part, i) => {
                if (i % 2 === 0) return part
                const code = document.createElement("code")
                code.textContent = part
                return code
            }),
        )
    }

    /** @param {HTMLInputElement} check */
    const ruleOf = (check) => /** @type {keyof Rules} */ (check.dataset.rule)

    /** The sites turned off, sorted. */
    const offSites = () =>
        Object.keys(settings.sites)
            .filter((h) => !settings.sites[h])
            .sort()

    function render() {
        on.checked = settings.on
        badge.checked = settings.badge
        for (const r of mode.querySelectorAll("input")) r.checked = r.value === settings.mode
        for (const check of rules) check.checked = settings.rules[ruleOf(check)]
        for (const [name, check] of lookups) check.checked = settings.lookups[name]
        traditional.checked = settings.traditional
        traditional.disabled = !settings.rules.text
        namesOn.checked = settings.names.on
        const off = Object.keys(settings.names.off).filter((k) => NAMES.has(k)).length
        namesOff.textContent = off ? t("optNamesOff", String(off)) : ""

        for (const f of forms) f.render()
    }

    function save() {
        send()
        render()
    }

    const lookupList = /** @type {HTMLElement} */ (document.getElementById("lookups"))
    const lookupRow = /** @type {HTMLTemplateElement} */ (document.getElementById("lookup"))

    /**
     * Adds the switch of a site lookup to the list, made from the template.
     *
     * @param {Lookup} name
     */
    function lookupSwitch(name) {
        const row = /** @type {DocumentFragment} */ (lookupRow.content.cloneNode(true))
        const check = /** @type {HTMLInputElement} */ (row.querySelector("input"))
        fill(/** @type {Element} */ (row.querySelector("span")), t(`lookup_${name}`))
        fill(/** @type {Element} */ (row.querySelector("small")), t(`lookup_${name}Asks`))
        const info = /** @type {HTMLAnchorElement} */ (row.querySelector(".info"))
        info.hash = name

        check.addEventListener("change", () => {
            settings.lookups[name] = check.checked
            save()
        })
        lookupList.append(row)
        return /** @type {const} */ ([name, check])
    }

    const lookups = LOOKUPS.map(lookupSwitch)

    /**
     * The host of a line, which takes a host or a URL; "" for a blank line, null if bad.
     *
     * @param {string} line
     */
    function hostOf(line) {
        const v = line.trim()
        if (!v) return ""

        // The parser lets through empty labels (a..b), and Chromium keeps a space as %20
        const host = siteOf(v.includes("://") ? v : `https://${v}`)
        return host && !host.includes("%") && !host.split(".").includes("") ? host : null
    }

    /**
     * A line of the mode list, as [host, mode]; null if bad.
     *
     * @param {string} line
     * @returns {[string, Mode] | null}
     */
    function modeOf(line) {
        const [site = "", word = "", ...rest] = line.trim().split(/\s+/)
        const host = hostOf(site)
        return host && MODES.includes(/** @type {Mode} */ (word)) && !rest.length
            ? [host, /** @type {Mode} */ (word)]
            : null
    }

    /**
     * A list box in a form: Save is enabled only when the box has changes and every line is good;
     * saving hands the parsed lines to `apply`.
     *
     * @template T
     * @param {{
     *     id: string
     *     lines: () => string[]
     *     parse: (line: string) => T | null
     *     apply: (items: T[]) => void
     *     bad: string
     *     hint: string
     *     paint?: (box: HTMLTextAreaElement) => void
     * }} o
     */
    function listForm({ id, lines, parse, apply, bad, hint, paint }) {
        const form = /** @type {HTMLFormElement} */ (document.getElementById(id))
        const box = /** @type {HTMLTextAreaElement} */ (form.querySelector("textarea"))
        const status = /** @type {HTMLOutputElement} */ (form.querySelector("output"))
        const saveButton = /** @type {HTMLButtonElement} */ (form.querySelector("button"))
        const filled = () => box.value.split("\n").filter((l) => l.trim())

        function updateSave() {
            saveButton.disabled = box.value === box.defaultValue || !box.validity.valid
        }

        /** Checks every line and shows the first error next to Save; true if all are good. */
        function check() {
            const n = box.value.split("\n").findIndex((l) => l.trim() && parse(l) === null)
            box.setCustomValidity(n < 0 ? "" : t(bad, String(n + 1)))
            fill(status, box.validationMessage)
            updateSave()
            return n < 0
        }

        box.placeholder = t(hint)
        box.addEventListener("input", () => {
            check()
            paint?.(box)
        })
        box.addEventListener("scroll", () => paint?.(box))
        form.addEventListener("submit", (e) => {
            e.preventDefault()
            if (!check()) return
            apply(filled().map((l) => /** @type {T} */ (parse(l))))

            // Reset first, so the render after saving fills the box with the saved list
            form.reset()
            save()

            // Reset clears the status too, and the next edit clears this
            status.textContent = t("optSaved")
        })

        return {
            render() {
                // Edits not saved yet stay, since the default value only fills a box not edited
                box.defaultValue = lines().join("\n")
                updateSave()
                paint?.(box)
            },
        }
    }

    /**
     * Shows the box's text in the pre under it, with each mode word colored by its mode.
     *
     * @param {HTMLTextAreaElement} box
     */
    function paintModes(box) {
        const pre = /** @type {HTMLPreElement} */ (box.previousElementSibling)
        const parts = box.value.split("\n").flatMap((line) => {
            const [, head = line, word = "", tail = ""] = /^(\s*\S+\s+)(\S+)(.*)$/.exec(line) ?? []
            const span = document.createElement("span")
            span.textContent = word
            if (MODES.includes(/** @type {Mode} */ (word))) span.dataset.mode = word
            return [head, span, tail, "\n"]
        })

        // A last empty line needs a character to keep its height
        pre.replaceChildren(...parts, " ")
        pre.scrollTop = box.scrollTop
    }

    const forms = [
        listForm({
            id: "off",
            lines: offSites,
            parse: (l) => hostOf(l),
            apply(hosts) {
                for (const h of offSites()) delete settings.sites[h]
                for (const h of hosts) settings.sites[h] = false
            },
            bad: "optBadSite",
            hint: "optSitePlaceholder",
        }),
        listForm({
            id: "modes",
            lines: () =>
                Object.keys(settings.modes)
                    .sort()
                    .map((h) => `${h} ${settings.modes[h]}`),
            parse: modeOf,
            apply: (items) => (settings.modes = Object.fromEntries(items)),
            bad: "optBadMode",
            hint: "optModePlaceholder",
            paint: paintModes,
        }),
    ]

    /** Sets up the page: its text, its events and the first render. */
    function main() {
        document.documentElement.lang = api.i18n.getUILanguage()
        document.title = t("optTitle")
        version.textContent = `v${api.runtime.getManifest().version}`
        for (const e of document.querySelectorAll("[data-i18n]")) {
            fill(e, t(/** @type {string} */ (e.getAttribute("data-i18n"))))
        }
        for (const e of document.querySelectorAll("[data-i18n-title]")) {
            e.setAttribute("title", t(/** @type {string} */ (e.getAttribute("data-i18n-title"))))
        }

        // Screen readers name each docs link after its check box
        for (const a of document.querySelectorAll("a.info")) {
            const name = a.previousElementSibling?.querySelector("span")?.textContent ?? ""
            a.setAttribute("aria-label", t("optDocsLabel", name))
        }

        // Docs links go to the docs in the extension's language
        const DOCS = "https://cnblockers.github.io/cnblock/"
        for (const a of /** @type {NodeListOf<HTMLAnchorElement>} */ (
            document.querySelectorAll(`a[href^="${DOCS}"]`)
        )) {
            a.href = a.href.replace(DOCS, t("docsUrl"))
        }

        on.addEventListener("change", () => {
            settings.on = on.checked
            save()
        })

        badge.addEventListener("change", () => {
            settings.badge = badge.checked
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

        namesOn.addEventListener("change", () => {
            settings.names.on = namesOn.checked
            save()
        })

        traditional.addEventListener("change", () => {
            settings.traditional = traditional.checked
            save()
        })

        // The popup changes settings while this tab is behind; read them again on return
        addEventListener("focus", () => reload().then(render))

        render()
    }

    main()
})()
