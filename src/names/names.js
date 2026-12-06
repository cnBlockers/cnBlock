// A table of every listed name, each with its own switch; only the names turned off are saved.
// Only the rows in view exist on the page, so it stays fast however long the list gets.
;(async () => {
    const el = (/** @type {string} */ id) =>
        /** @type {HTMLElement} */ (document.getElementById(id))
    const filter = /** @type {HTMLInputElement} */ (el("filter"))
    const all = /** @type {HTMLInputElement} */ (el("all"))
    const filterOn = el("filterOn")
    const count = el("count")
    const chips = el("chips")
    const columnMenu = el("columns")
    const disabled = el("disabled")
    const scroller = /** @type {HTMLElement} */ (document.querySelector(".scroll"))
    const space = /** @type {HTMLElement} */ (document.querySelector(".space"))
    const rowsBox = /** @type {HTMLElement} */ (document.querySelector(".rows"))
    const heads = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("[data-key]"))

    const { settings, save, reload } = await pageSettings()

    /** Localized text for a key in `_locales`. */
    const t = (/** @type {string} */ key, /** @type {string | string[]} */ sub = "") =>
        api.i18n.getMessage(key, sub)

    /** @typedef {Genre | "shop"} Group */

    /**
     * A name, once per spelling text: its key, text, groups, companies and sites, the day it was
     * last seen, whether it is weak everywhere, its text by column and the text the search reads.
     *
     * @typedef {{
     *     key: string
     *     name: string
     *     groups: Group[]
     *     companies: string[]
     *     sites: string[]
     *     lastSeen: string
     *     weak: boolean
     *     fields: Record<string, string>
     *     text: string
     * }} Row
     */

    // The columns after the check box, with their widths
    /** @type {Record<string, string>} */
    const WIDTHS = {
        name: "minmax(8em, 2fr)",
        company: "minmax(6em, 1.2fr)",
        genre: "minmax(7em, 1fr)",
        seenOn: "minmax(8em, 2fr)",
        lastSeen: "10.5em",
    }
    const KEYS = Object.keys(WIDTHS)

    const groupName = (/** @type {Group} */ g) =>
        g === "shop" ? t("genreShop") : t(`rule${g[0].toUpperCase()}${g.slice(1)}`)

    // One row per spelling text, as its box turns all of them on or off together
    /** @type {Map<string, Row>} */
    const byKey = new Map()

    /**
     * Adds a spelling of a company or shop brand to its row.
     *
     * @param {Spelling} s
     * @param {Group} group
     * @param {{ company: string; seenOn?: string[]; lastSeen?: string }} o
     */
    function add(s, group, { company, seenOn = [], lastSeen = "" }) {
        const name = spellingText(s)
        const key = name.toLowerCase()
        const fields = {}
        const blank = {
            key,
            name,
            groups: [],
            companies: [],
            sites: [],
            lastSeen,
            weak: true,
            fields,
            text: "",
        }
        const r = byKey.get(key) ?? byKey.set(key, blank).get(key)
        if (!r) return

        // A name strong anywhere counts alone, so it is weak only if weak everywhere
        r.weak &&= typeof s !== "string" && Boolean(s.weak)
        const join = (/** @type {string[]} */ list, /** @type {string[]} */ more) =>
            list.push(...more.filter((x) => !list.includes(x)))
        join(r.groups, [group])
        join(r.companies, [company])
        join(r.sites, seenOn)
        if (lastSeen > r.lastSeen) r.lastSeen = lastSeen
    }

    for (const c of COMPANIES) for (const g of GENRES) for (const s of c[g] ?? []) add(s, g, c)
    for (const b of SHOP_BRANDS) for (const s of b.names) add(s, "shop", { ...b, company: b.brand })

    const rows = [...byKey.values()]
    for (const r of rows) {
        const genre = r.groups.map(groupName).join(", ")
        r.fields = {
            name: r.name,
            company: r.companies.join(", "),
            genre,
            seenOn: r.sites.join(", "),
            lastSeen: r.lastSeen,
        }
        r.text = Object.values(r.fields).join("\n")
    }

    const off = (/** @type {Row} */ r) => Boolean(settings.names.off[r.key])

    // The rows in sort order, and those of them the filters let through
    let order = rows
    let list = rows

    // Whether the search and chips apply, the chips picked, and the search words to mark
    let filtering = true
    /** @type {Set<string>} */
    const picked = new Set()
    /** @type {RegExp | null} */
    let marks = null

    const escape = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

    /**
     * The search words, which a row must all have: "!" before one leaves its rows out, and "/.../"
     * is a regex.
     *
     * @param {string} query
     */
    function terms(query) {
        return query
            .split(/\s+/)
            .filter((w) => w.replace(/^!/, ""))
            .map((w) => {
                const not = w.startsWith("!")
                const word = not ? w.slice(1) : w
                const regex = /^\/(.+)\/$/.exec(word)?.[1]
                let re
                try {
                    re = new RegExp(regex ?? escape(word), "i")
                } catch {
                    re = new RegExp(escape(word), "i")
                }
                return { re, not }
            })
    }

    /** Applies the search and chips to the rows in sort order, then draws them. */
    function narrow() {
        const words = filtering ? terms(filter.value) : []
        const groups = filtering ? GROUPS.filter((g) => picked.has(g)) : []
        const onlyOff = filtering && picked.has("allowed")
        list = order.filter(
            (r) =>
                (!groups.length || r.groups.some((g) => groups.includes(g))) &&
                (!onlyOff || off(r)) &&
                words.every(({ re, not }) => re.test(r.text) !== not),
        )

        const shown = words.filter((w) => !w.not).map((w) => w.re.source)
        marks = shown.length ? new RegExp(shown.join("|"), "gi") : null
        space.style.height = `${list.length * ROW}px`
        render()
    }

    // The row height in pixels, from the page style
    const ROW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--row"))

    // The row elements, reused for whichever rows are in view, and the row each one shows
    /** @type {HTMLElement[]} */
    const pool = []
    /** @type {WeakMap<HTMLElement, Row>} */
    const shownIn = new WeakMap()

    /** A row element: a check box cell and a cell per column. */
    function rowElement() {
        const line = document.createElement("div")
        line.className = "row"
        line.role = "row"
        const box = document.createElement("input")
        box.type = "checkbox"
        const cells = [...Array(KEYS.length + 1)].map(() => document.createElement("span"))
        cells[0].append(box)
        line.append(...cells)
        box.addEventListener("change", () => {
            const r = shownIn.get(line)
            if (r) turn([r], box.checked)
        })

        // The name toggles the box, a genre its chip, and a company or site goes in or out of
        // the search
        cells[1].addEventListener("click", () => box.click())
        line.addEventListener("click", (e) => {
            const item = /** @type {HTMLElement} */ (e.target).closest(".item")
            const { group, word } = /** @type {HTMLElement | null} */ (item)?.dataset ?? {}
            if (group) chipOf(/** @type {Group} */ (group)).click()
            else if (word) toggleWord(word)
        })
        rowsBox.append(line)
        return line
    }

    /**
     * A text with the search words in bold.
     *
     * @param {string} text
     * @returns {(string | Element)[]}
     */
    function marked(text) {
        if (!marks) return [text]
        /** @type {(string | Element)[]} */
        const parts = []
        let at = 0
        for (const m of text.matchAll(marks)) {
            if (!m[0]) continue
            const mark = document.createElement("mark")
            mark.textContent = m[0]
            parts.push(text.slice(at, m.index), mark)
            at = m.index + m[0].length
        }
        return [...parts, text.slice(at)]
    }

    /**
     * Clickable items with the search words in bold, and faint commas between them.
     *
     * @param {[string, Record<string, string>][]} items Each item's text and data
     */
    function items(items) {
        return items.flatMap(([text, data], i) => {
            const comma = document.createElement("span")
            comma.className = "comma"
            comma.textContent = ", "
            const item = document.createElement("span")
            item.className = "item"
            Object.assign(item.dataset, data)
            item.append(...marked(text))
            return [...(i ? [comma] : []), item]
        })
    }

    /**
     * Adds a word to the search, or takes it out if it is there already.
     *
     * @param {string} word
     */
    function toggleWord(word) {
        const padded = ` ${filter.value.trim().replace(/\s+/g, " ")} `
        const at = padded.toLowerCase().indexOf(` ${word.toLowerCase()} `)
        const rest = padded.slice(0, at) + padded.slice(at + word.length + 1)
        filter.value = (at < 0 ? padded + word : rest).trim()
        filterSwitch(true)
    }

    const chipOf = (/** @type {Group} */ g) =>
        /** @type {HTMLElement} */ (chips.querySelector(`[data-chip="${g}"]`))

    /**
     * Fills a row element with a row, or hides it past the end of the list.
     *
     * @param {HTMLElement} line
     * @param {Row | undefined} r
     * @param {boolean} again Whether to fill it even if it shows the same row
     */
    function fill(line, r, again) {
        if (!again && shownIn.get(line) === r) return
        line.hidden = !r
        if (!r) return void shownIn.delete(line)

        shownIn.set(line, r)
        const box = /** @type {HTMLInputElement} */ (line.querySelector("input"))
        box.checked = !off(r)
        box.ariaLabel = r.name
        line.toggleAttribute("data-off", off(r))
        /** @type {Record<string, (string | Element)[]>} */
        const parts = {
            name: marked(r.name),
            company: items(r.companies.map((c) => [c, { word: c }])),
            genre: items(r.groups.map((g) => [groupName(g), { group: g }])),
            seenOn: items(r.sites.map((site) => [site, { word: site }])),
            lastSeen: marked(r.lastSeen),
        }
        KEYS.forEach((k, i) => {
            const cell = line.children[i + 1]
            cell.replaceChildren(...parts[k])
            cell.setAttribute("title", r.fields[k])
        })

        // An ambiguous name says why it may not hide
        const name = line.children[1]
        name.classList.toggle("weak", r.weak)
        if (r.weak) name.setAttribute("title", `${r.name}\n${t("namesWeakTip")}`)
    }

    /**
     * Draws the rows in view.
     *
     * @param {boolean} [again] Whether to fill row elements that show the same row
     */
    function draw(again = false) {
        const first = Math.floor(scroller.scrollTop / ROW)
        const need = Math.ceil(scroller.clientHeight / ROW) + 1
        while (pool.length < need) pool.push(rowElement())
        rowsBox.style.translate = `0 ${first * ROW}px`
        pool.forEach((line, i) => fill(line, list[first + i], again))
    }

    // Each chip with its count of rows, which only the Always Allowed chip changes
    /** @type {[string, HTMLElement, HTMLElement][]} */
    const chipList = []

    /**
     * Whether a row is one a chip picks.
     *
     * @param {string} id
     * @param {Row} r
     */
    const picks = (id, r) =>
        id === "allowed" ? off(r) : r.groups.includes(/** @type {Group} */ (id))

    /** Draws everything the settings or the list decide. */
    function render() {
        for (const [id, chip, n] of chipList) {
            chip.ariaPressed = String(picked.has(id))
            n.textContent = String(rows.filter((r) => picks(id, r)).length)
        }
        disabled.hidden = settings.names.on
        const on = list.filter((r) => !off(r)).length
        all.checked = list.length > 0 && on === list.length
        all.indeterminate = on > 0 && on < list.length
        count.textContent = t("namesCount", [String(list.length), String(rows.length)])
        draw(true)
    }

    /**
     * Turns names on or off; all rows with the same spelling follow.
     *
     * @param {Row[]} names
     * @param {boolean} on
     */
    function turn(names, on) {
        for (const r of names) {
            if (on) delete settings.names.off[r.key]
            else settings.names.off[r.key] = true
        }
        save()
        render()
    }

    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })

    /**
     * Sorts the rows by a column: clicks go ascending, descending, then back to the list order.
     *
     * @param {HTMLElement} head
     */
    function sortBy(head) {
        const key = /** @type {string} */ (head.dataset.key)
        const sort = { "": "ascending", ascending: "descending", descending: "" }[
            head.ariaSort ?? ""
        ]
        for (const h of heads) h.ariaSort = null
        head.ariaSort = sort || null

        const way = sort === "ascending" ? 1 : -1
        order = sort
            ? rows.toSorted((a, b) => collator.compare(a.fields[key], b.fields[key]) * way)
            : rows
        narrow()
    }

    /**
     * Turns the search and chips on or off, keeping what they hold.
     *
     * @param {boolean} on
     */
    function filterSwitch(on) {
        filtering = on
        filterOn.ariaPressed = String(on)
        narrow()
    }

    /**
     * A check box in a menu, with its label.
     *
     * @param {HTMLElement} menu
     * @param {string} text
     * @param {(on: boolean) => void} change
     */
    function menuItem(menu, text, change) {
        const label = document.createElement("label")
        const box = document.createElement("input")
        box.type = "checkbox"
        box.addEventListener("change", () => change(box.checked))
        label.append(box, text)
        menu.append(label)
        return box
    }

    /**
     * Opens a menu under its button, right edges lined up, and marks the button open.
     *
     * @param {HTMLElement} menu
     */
    function placeMenu(menu) {
        const button = /** @type {HTMLElement} */ (
            document.querySelector(`[popovertarget="${menu.id}"]`)
        )
        button.ariaExpanded = "false"
        // Placed before it shows, with its right edge under the button's, so it never jumps
        menu.addEventListener("beforetoggle", (e) => {
            const open = /** @type {ToggleEvent} */ (e).newState === "open"
            button.ariaExpanded = String(open)
            if (!open) return
            const r = button.getBoundingClientRect()
            menu.style.top = `${r.bottom + 4}px`
            menu.style.right = `${document.documentElement.clientWidth - r.right}px`
        })
    }

    // Columns shown are a choice of this page alone, so they stay in its own storage; only the
    // columns turned away from their default are saved, so a new default reaches everyone
    const COLUMNS = "names.columns"
    const HIDDEN = new Set(["seenOn", "lastSeen"])
    /** @type {Record<string, boolean>} */
    const columns = JSON.parse(localStorage.getItem(COLUMNS) ?? "{}")
    const hidden = (/** @type {string} */ k) => !(columns[k] ?? !HIDDEN.has(k))
    const columnStyle = document.head.appendChild(document.createElement("style"))

    /** Lays out the columns shown; the check boxes take the first one. */
    function showColumns() {
        const shown = KEYS.filter((k) => !hidden(k))
        columnStyle.textContent = [
            `.row { grid-template-columns: 32px ${shown.map((k) => WIDTHS[k]).join(" ")} }`,
            ...KEYS.map((k, i) =>
                hidden(k) ? `.row > :nth-child(${i + 2}) { display: none }` : "",
            ),
        ].join("\n")
    }

    document.documentElement.lang = api.i18n.getUILanguage()
    document.title = t("namesTitle")
    for (const e of document.querySelectorAll("[data-i18n]")) {
        e.textContent = t(/** @type {string} */ (e.getAttribute("data-i18n")))
    }
    filter.placeholder = t("namesFilter")
    filter.title = t("namesSearchTip")
    filterOn.title = t("namesFilterTip")
    all.title = t("namesToggle")

    // Every column but the name can be hidden
    for (const h of [...heads].slice(1)) {
        const key = /** @type {string} */ (h.dataset.key)
        const box = menuItem(columnMenu, h.textContent ?? "", (on) => {
            if (on === HIDDEN.has(key)) columns[key] = on
            else delete columns[key]
            localStorage.setItem(COLUMNS, JSON.stringify(columns))
            showColumns()
        })
        box.checked = !hidden(key)
    }

    // Chips narrow the rows: groups add up, the others each narrow further
    /** @type {Group[]} */
    const GROUPS = [...GENRES, "shop"]
    // The chips after the line go in a group, so the line never wraps alone
    let group = chips
    for (const id of [...GROUPS, "", "allowed"]) {
        if (!id) {
            group = chips.appendChild(document.createElement("span"))
            group.className = "group"
            group.append(document.createElement("hr"))
            continue
        }
        const chip = document.createElement("button")
        chip.type = "button"
        chip.ariaPressed = "false"
        chip.dataset.chip = id
        const n = document.createElement("span")
        n.className = "n"
        chip.append(id === "allowed" ? t("namesAllowed") : groupName(/** @type {Group} */ (id)), n)
        if (id === "allowed") chip.title = t("namesAllowedTip")
        chipList.push([id, chip, n])

        chip.addEventListener("click", () => {
            if (!picked.delete(id)) picked.add(id)
            filterSwitch(true)
        })
        group.append(chip)
    }

    placeMenu(columnMenu)
    showColumns()

    for (const h of heads) h.addEventListener("click", () => sortBy(h))
    all.addEventListener("change", () => turn(list, all.checked))
    filter.addEventListener("input", () => filterSwitch(true))
    filterOn.addEventListener("click", () => filterSwitch(!filtering))
    scroller.addEventListener("scroll", perFrame(draw), { passive: true })
    new ResizeObserver(perFrame(draw)).observe(scroller)

    // Options or the popup change settings while this tab is behind; read them again on return
    addEventListener("focus", () => reload().then(narrow))

    narrow()

    // All rows show now, so the count is at its widest; keep that width so nothing moves
    count.style.minWidth = `${Math.ceil(count.getBoundingClientRect().width)}px`
})()
