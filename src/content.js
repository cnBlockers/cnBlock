// Whether to hide Chinese on this site right now, and how.
let active = false
/** @type {Mode} */
let mode = "hide"

// Debug switch from the toolbar menu: outline what would be hidden, on all sites
let debug = false

// Switch from the toolbar menu: show the hidden count on the icon
let badge = true

// Per-site rules: the unit to hide around a block, instead of guessing it, optionally the
// grid cell around a unit (so no empty cell stays), and optionally a text that marks a
// block to hide whatever its language.
/** @type {Record<string, {unit: string, outer?: string, mark?: RegExp}>} */
const RULES = {
    "youtube.com": {
        outer: "ytd-rich-item-renderer",
        unit: [
            "ytd-video-renderer",
            "ytd-channel-renderer",
            "ytd-playlist-renderer",
            "ytd-rich-item-renderer",
            "ytd-compact-video-renderer",
            "ytd-grid-video-renderer",
            "ytd-reel-item-renderer",
            "ytd-comment-thread-renderer",
            "yt-lockup-view-model",
            "ytm-shorts-lockup-view-model",
            "a.ytp-modern-videowall-still",
        ].join(),
    },
    // "reddit.com": "shreddit-comment, shreddit-post",
    "x.com": {
        unit: 'article[data-testid="tweet"],[data-testid="UserCell"]',
        // The label line X adds to a post it translated from Chinese, with its link
        mark: /^\s*中国語からの翻訳\s*原文を表示\s*$|^\s*Translated from Chinese\b/,
    },
}

const key = location.hostname
const site = RULES[withParents(key).find((h) => Object.hasOwn(RULES, h)) ?? ""]
const rule = site?.unit

/**
 * The site's unit around el, widened to its grid cell if it has one.
 * @param {Element} el
 */
function ruleUnit(el) {
    const unit = rule ? el.closest(rule) : null
    return (site?.outer && unit?.closest(site.outer)) || unit
}
let seen = new WeakSet()

const style = document.createElement("style")
// The :root prefix beats a page rule like ".card { display: flex !important }"
// Hidden table cells only go blank, so the table keeps its layout
style.textContent = /*css*/ `
:root [data-hs=hide] {
    display: none !important
}
:root td[data-hs=hide], :root th[data-hs=hide] {
    display: table-cell !important;
    visibility: hidden !important;
}
:root [data-hs=empty] {
    visibility: hidden !important;
}
:root [data-hs=blur] {
    filter: blur(11px) !important;
    opacity: 0.75 !important;
    user-select: none !important;
}
:root [data-hs=outline] {
    outline: 2px dashed red !important;
    outline-offset: -2px !important;
}`
document.documentElement.append(style)

/**
 * Mark the element hidden in the current mode and out of reach of clicks and keys,
 * except outlined ones, which stay usable to inspect.
 * @param {Element} el
 */
function hide(el) {
    el.setAttribute("data-hs", mode)
    el.toggleAttribute("inert", mode !== "outline")
}

/** @param {Element} el */
function show(el) {
    el.removeAttribute("data-hs")
    el.removeAttribute("inert")
}

// Climb from text node to nearest block, then hide the unit around it.
const INLINE = /^(inline|contents)$/

// Containers bigger than this are never hidden.
const MAX = 2000

/**
 * Text an element shows. Unlike textContent it skips hidden text and style tags,
 * but it is empty for elements not rendered, so fall back to textContent there.
 * @param {Element} e
 */
function textOf(e) {
    return (e instanceof HTMLElement && e.innerText) || e.textContent || ""
}

// Post-like units a block can sit in.
const CARD = "article,li,ul,td,th,[role=article],[role=listitem]"

/**
 * A post-like unit around the block, if it is small and has no nested units.
 * @param {Element} b
 */
function cardOf(b) {
    const c = b.closest(CARD)
    return c && textOf(c).length <= MAX && !c.querySelector(CARD) ? c : null
}

/**
 * Same tag and class, so likely the same kind of item.
 * @param {Element} e
 */
function kind(e) {
    return `${e.localName}.${e.getAttribute("class")}`
}

/**
 * Nearest ancestor that repeats among its siblings, like a result in a list.
 * @param {Element} b
 */
function itemOf(b) {
    for (let e = b; e.parentElement; e = e.parentElement) {
        if (textOf(e).length > MAX) return null
        const dup = (/** @type {Element} */ x) => x !== e && kind(x) === kind(e)
        if (
            [...e.parentElement.children].some(dup) &&
            ![...e.getElementsByTagName(e.localName)].some(dup)
        ) {
            return e
        }
    }
    return null
}

// Attributes whose values get rendered, like image alt, tooltips and accessible names.
const ATTRS = ["aria-label", "aria-description", "alt", "title", "placeholder"]
const ATTR_SEL = ATTRS.map((a) => `[${a}]`).join(",")

/** @param {Element} e */
function attrText(e) {
    return ATTRS.map((a) => e.getAttribute(a) ?? "").join(" ")
}

/**
 * Attribute text inside a block that its own text does not show, like tooltips or alt.
 * @param {Element} b
 * @param {string} text
 */
function attrsIn(b, text) {
    const vals = [b, ...b.querySelectorAll(ATTR_SEL)].flatMap((e) =>
        ATTRS.map((a) => e.getAttribute(a)?.trim() ?? ""),
    )
    return [...new Set(vals)].filter((v) => v && !text.includes(v)).join(" ")
}

/**
 * Nearest block-level element at or above el.
 * @param {Element} el
 */
function blockOf(el) {
    let b = el
    while (b.parentElement && INLINE.test(getComputedStyle(b).display)) b = b.parentElement
    return b
}

/**
 * The unit to hide for a block.
 * @param {Element} b
 */
function unitOf(b) {
    return rule ? (ruleUnit(b) ?? b) : (cardOf(b) ?? itemOf(b) ?? b)
}

// Text the scan never reads: already hidden, editable or code.
const SKIP = "[data-hs],input,textarea,[contenteditable],script,style,code,pre"

/**
 * The unit to hide for a link: its rule unit or card, else the link with the wrappers
 * around it that hold nothing else.
 * @param {Element} a
 */
function linkUnit(a) {
    const unit = rule ? ruleUnit(a) : cardOf(a)
    if (unit) return unit

    let e = a
    for (let p = e.parentElement; p && p !== document.body; p = e.parentElement) {
        const alone = p.querySelectorAll("a[href]").length === 1
        if (!alone || textOf(p).trim() !== textOf(e).trim()) break
        e = p
    }
    return e
}

/** @param {Element} root */
function scanGeneric(root) {
    // Blocks already checked in this pass, since text is often split by tags like <em>
    const judged = new Set()
    // Hide after the loops, so reading layout does not rerun after every change
    /** @type {Element[]} */
    const hits = []

    /**
     * Hide the unit around el if what its block shows is blocked.
     * @param {Element} el
     */
    function check(el) {
        const b = blockOf(el)
        if (judged.has(b)) return
        judged.add(b)

        // Never hide big containers.
        if (b === document.body || b === document.documentElement) return
        const text = textOf(b)
        if (text.length > MAX) return
        const full = `${text} ${attrsIn(b, text)}`
        const lang = b.closest("[lang]")?.getAttribute("lang") ?? ""
        if (!blocked(full, lang) && !site?.mark?.test(text)) return
        hits.push(unitOf(b))
    }

    // Links to blocked sites, other than the page's own
    const links = settings.rules.links ? [root, ...root.querySelectorAll("a[href]")] : []
    for (const a of links) {
        if (!(a instanceof HTMLAnchorElement) || a.hostname === location.hostname) continue
        if (isBlockedHost(a.hostname) && !a.closest("[data-hs]")) hits.push(linkUnit(a))
    }

    if (settings.rules.text) {
        for (const e of [root, ...root.querySelectorAll(ATTR_SEL)]) {
            if (HAN.test(attrText(e)) && !e.closest("[data-hs],script,style")) check(e)
        }

        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        let n
        while ((n = /** @type {Text | null} */ (w.nextNode()))) {
            const el = n.parentElement
            if (!el || seen.has(el) || !(HAN.test(n.data) || site?.mark?.test(n.data))) continue
            if (el.closest(SKIP)) continue
            seen.add(el)
            check(el)
        }
    }

    hits.forEach(hide)
}

/** @param {Element} root */
function scan(root) {
    if (active) scanGeneric(root)
}

// Defaults until storage answers, so pages never flash content that should hide
let settings = DEFAULTS

// The settings the last scan hid by, besides the mode
let basis = ""

/**
 * Whether text is Chinese that the settings hide.
 * @param {string} t
 * @param {string} lang
 */
function blocked(t, lang) {
    return isChinese(t, lang) && !(settings.traditional && isTraditional(t, lang))
}

/**
 * Scan again if hiding was switched on or off or what to hide changed;
 * relabel hidden items if the mode changed.
 */
function apply() {
    const on = siteOn(settings, key)
    const was = mode
    const by = JSON.stringify([settings.traditional, settings.rules])
    mode = debug ? "outline" : siteMode(settings, key)
    if (on === active && by === basis) {
        if (mode !== was) document.querySelectorAll("[data-hs]").forEach(hide)
        report()
        return
    }
    active = on
    basis = by

    document.querySelectorAll("[data-hs]").forEach(show)
    seen = new WeakSet()
    scan(document.documentElement)
    shown = -1
    report()
}

// The count last sent to the background
let shown = -1

/** Tell the background if hiding is on and how many items are hidden, when it changed. */
function report() {
    const count = active && badge ? document.querySelectorAll("[data-hs]").length : 0
    if (count === shown) return
    shown = count
    api.runtime.sendMessage({ on: active, count }).catch(() => {})
}

async function reload() {
    settings = await loadSettings()
    const flags = await api.storage.local.get(["debug", "badge"])
    debug = Boolean(flags.debug)
    badge = Boolean(flags.badge ?? true)
    apply()
}

apply()
reload()
api.storage.onChanged.addListener((_, area) => {
    if (area === "local") reload()
})

/**
 * A short CSS-like path to an element, e.g. main > ul.list > li.item.
 * @param {Element} el
 */
function pathOf(el) {
    const parts = []
    /** @type {Element | null} */
    let e = el
    for (; e && e !== document.body; e = e.parentElement) {
        const classes = [...e.classList].map((c) => `.${c}`).join("")
        parts.unshift(`${e.localName}${e.id ? `#${e.id}` : ""}${classes}`)
    }
    return parts.slice(-6).join(" > ")
}

/** Blocks with Han text that stayed visible, as JSON to paste for analysis. */
function missed() {
    /** @type {Set<Element>} */
    const blocks = new Set()
    const w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT)
    let n
    while ((n = /** @type {Text | null} */ (w.nextNode()))) {
        const el = n.parentElement
        if (el && HAN.test(n.data) && !el.closest(SKIP)) blocks.add(blockOf(el))
    }
    blocks.delete(document.body)

    const items = [...blocks].map((b) => {
        const text = textOf(b).slice(0, MAX)
        return {
            lang: b.closest("[lang]")?.getAttribute("lang") ?? "",
            text,
            attrs: attrsIn(b, text),
            block: pathOf(b),
            unit: pathOf(unitOf(b)),
        }
    })
    return JSON.stringify({ url: location.href, items }, null, 2)
}

api.runtime.onMessage.addListener((msg) => {
    if (msg.copy) navigator.clipboard.writeText(missed())
})

/** @type {Set<Element>} */
let q = new Set()
let queued = false

// Rescan added nodes once per frame, since pages can change many times per frame
new MutationObserver((ms) => {
    if (!active) return

    // Added or edited text is checked through its parent element
    for (const m of ms) {
        if (m.target instanceof Element && m.type === "attributes") q.add(m.target)
        if (m.type === "characterData" && m.target.parentElement) {
            seen.delete(m.target.parentElement)
            q.add(m.target.parentElement)
        }
        for (const n of m.addedNodes) {
            const el = n instanceof Element ? n : n.parentElement
            if (!el) continue
            if (el !== n) seen.delete(el)
            q.add(el)
        }
    }
    if (queued) return

    queued = true
    requestAnimationFrame(() => {
        queued = false
        const batch = q
        q = new Set()
        batch.forEach(scan)
        report()
    })
}).observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ATTRS,
})
