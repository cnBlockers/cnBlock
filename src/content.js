// Whether to hide Chinese on this site right now, and how.
let active = false

// Whether the page was one of cnBlock's own when last applied
let ours = false

/** @type {Mode} */
let mode = "blur"

// The genres of names to hide: all of them while names are on
/** @type {Genre[]} */
let genres = []

// Per-site rules: the unit to hide around a block, instead of guessing it, optionally the
// grid cell around a unit (so no empty cell stays), the next sibling that hides with a unit,
// and a text that marks a block to hide whatever its language.
/** @typedef {{ unit: string; outer?: string; next?: string; mark?: RegExp }} Rule */
/** @type {Rule} */
const GOOGLE = { unit: "div.MjjYud,[data-news-cluster-id],div.ivg-i" }

// Search results, ranking items, item cards and carousel slides; item pages are shop-made
const RAKUTEN = {
    unit: [
        ".searchresultitem",
        ".rnkRanking_top3box",
        ".rnkRanking_after4box",
        '[class*="item-card--"]',
        ".slick-slide",
    ].join(),
}

/** @type {Record<string, Rule>} */
const RULES = {
    "google.com": GOOGLE,
    "google.co.jp": GOOGLE,
    "bing.com": { unit: "li.b_algo,li.b_ans" },
    "duckduckgo.com": { unit: "li" },
    "search.yahoo.co.jp": { unit: "div.sw-CardBase,div.sw-Thumbnail" },
    "search.yahoo.com": { unit: "div.algo" },
    "search.brave.com": { unit: "div.snippet" },
    "ecosia.org": { unit: "article.result" },
    "startpage.com": { unit: "div.result" },
    // Cards and ranking items; the day lists and sidebars hold many of them
    "watch.impress.co.jp": { unit: 'li.item,li[class*="rank-"]' },
    // Cards widened to their list item or slide; the hero cells differ in class names
    "famitsu.com": {
        unit: '.swiper-slide,li,[class*="_cardContainer"]',
        outer: ".swiper-slide,li",
    },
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
    "reddit.com": {
        unit: [
            "shreddit-post",
            "shreddit-ad-post",
            "shreddit-comment",
            "community-highlight-card",
            "shreddit-title",
            '[data-testid="search-post-with-content-preview"]',
            '[data-testid="search-post-unit"]',
            '[data-testid="search-sdui-comment-unit"]',
            '[data-testid="search-community"]',
        ].join(),
    },
    "tver.jp": {
        // A card, or the whole series or episode page when its own title hits
        unit: 'li,[class*="Series_container"],[class*="Episode_container"]',
        // Titles of dubbed Chinese series start with their genre
        mark: /^\s*(中国(ドラマ|時代劇|映画|アニメ)|華流)/,
    },
    // Cards of works, users and comments (as in pixiv.js), and the cells of the creator rows
    // on the requests page, where the guess took a whole row
    "pixiv.net": {
        unit: [
            'li:has(a[href^="/users/"],a[href*="/artworks/"],a[href*="/novel/show.php"])',
            '[data-ga4-label="thumbnail"]',
            '[data-ga4-label="work_content"]',
            "[data-cb-unit]",
            "ul > div",
        ].join(),
    },
    // Paragraphs, list items, cells, figures and headings; the guess took whole sections
    // and the language popup
    "wikipedia.org": {
        unit: "p,li,td,th,dt,dd,figure,blockquote,caption,.mw-heading,.thumb,.gallerybox",
    },
    // A comment with its replies, a reply or a list item; else the block, like a paragraph
    "news.yahoo.co.jp": { unit: "li" },
    // Search results, repo cards, comments and list rows, but not lists inside a comment
    "github.com": {
        unit: [
            '[data-testid="results-list"] > div',
            "article:not(.markdown-body)",
            '[data-testid="issue-body"]',
            ".react-issue-comment",
            "li:not(.markdown-body li)",
        ].join(),
    },
    // A story row with the info row under it, a comment row, or a story or comment page's head
    "news.ycombinator.com": {
        unit: "table.fatitem,tr.athing:not(.fatitem tr)",
        next: "tr:not(.athing)",
    },
    // Search results, stories and comments alike; a long comment made the guess take a paragraph
    "hn.algolia.com": { unit: "article" },
    "www.rakuten.co.jp": RAKUTEN,
    "search.rakuten.co.jp": RAKUTEN,
    "ranking.rakuten.co.jp": RAKUTEN,
    "x.com": {
        unit: 'article[data-testid="tweet"],[data-testid="UserCell"]',
        // The label X adds to a post translated from Chinese (English may be a lone node)
        mark: /^\s*(中国語からの翻訳\s*原文を表示|Translated from Chinese(\s*Show original)?)\s*$/,
    },
}

const key = location.hostname
const site = RULES[withParents(key).find((h) => Object.hasOwn(RULES, h)) ?? ""]
const rule = site?.unit

/**
 * The site's unit around el, widened to its grid cell if it has one.
 *
 * @param {Element} el
 */
function ruleUnit(el) {
    const unit = rule ? el.closest(rule) : null
    return (site?.outer && unit?.closest(site.outer)) || unit
}
let seen = new WeakSet()

// Units the scan hid; the site scripts hide theirs on their own
let own = new WeakSet()

/**
 * Elements hidden in a mode, with the sibling that hides with each.
 *
 * @param {Mode} m
 */
const hiddenIn = (m) =>
    `:root [data-hs=${m}]` + (site?.next ? `, :root [data-hs=${m}] + ${site.next}` : "")

const style = document.createElement("style")
// The :root prefix beats a page rule like ".card { display: flex !important }"
// Hidden table cells only go blank, so the table keeps its layout
style.textContent = /*css*/ `
${hiddenIn("hide")} {
    display: none !important
}
:root td[data-hs=hide], :root th[data-hs=hide] {
    display: table-cell !important;
    visibility: hidden !important;
}
${hiddenIn("empty")} {
    visibility: hidden !important;
}
${hiddenIn("blur")} {
    filter: blur(11px) !important;
    opacity: 0.75 !important;
    user-select: none !important;
    pointer-events: none !important;
}
${hiddenIn("mark")} {
    outline: 2px dashed red !important;
    outline-offset: 0 !important;
}
:root [data-hs-peek] {
    outline: 4px solid #f5c400 !important;
    outline-offset: 2px !important;
}`
document.documentElement.append(style)

// Ports of open list windows
/** @type {Set<chrome.runtime.Port>} */
const loggers = new Set()
let listTimer = 0
let lastList = ""

/** What list windows show: the site and its hidden items. */
const listMessage = () => ({ host: siteOf(location.href), items: hiddenList() })

/** Sends the list to open list windows when it changed, at most 4 times a second. */
function listChanged() {
    if (!loggers.size || listTimer) return
    listTimer = setTimeout(() => {
        listTimer = 0
        const msg = listMessage()
        const text = JSON.stringify(msg)
        if (text === lastList) return
        lastList = text
        for (const port of loggers) port.postMessage(msg)
    }, 250)
}

// Why each hidden item is hidden, kept apart so the page's markup stays as it is
/** @type {WeakMap<Element, Why>} */
const reasons = new WeakMap()

/**
 * Mark the element hidden in the current mode and out of reach of clicks and keys, except in Mark
 * mode, where it stays usable.
 *
 * @param {Element} el
 * @param {Why} [why]
 */
function hide(el, why) {
    el.setAttribute("data-hs", mode)
    el.toggleAttribute("inert", mode !== "mark")
    if (why) reasons.set(el, why)
    listChanged()
}

/** @param {Element} el */
function show(el) {
    el.removeAttribute("data-hs")
    el.removeAttribute("inert")
    listChanged()
}

// Climb from text node to nearest block, then hide the unit around it.
const INLINE = /^(inline|contents)$/

// Containers bigger than this are never hidden.
const MAX = 2000

/**
 * Text an element shows. Unlike textContent it skips hidden text and style tags, but it is empty
 * for elements not rendered, so fall back to textContent there.
 *
 * @param {Element} e
 */
function textOf(e) {
    return (e instanceof HTMLElement && e.innerText) || e.textContent || ""
}

// Post-like units a block can sit in.
const CARD = "article,li,ul,td,th,[role=article],[role=listitem]"

// Slides of common carousel libraries
const SLIDE = [
    ".swiper-slide",
    ".slick-slide",
    ".splide__slide",
    ".owl-item",
    ".glide__slide",
    "[aria-roledescription=slide]",
].join(",")

/**
 * A post-like unit around the block, if it is small and has no nested units; the slide instead if
 * the unit holds a whole carousel.
 *
 * @param {Element} b
 */
function cardOf(b) {
    const c = b.closest(CARD)
    if (!c || textOf(c).length > MAX || c.querySelector(CARD)) return null
    const s = b.closest(SLIDE)
    return s && c.contains(s) ? s : c
}

/**
 * Same tag and class, so likely the same kind of item.
 *
 * @param {Element} e
 */
function kind(e) {
    return `${e.localName}.${e.getAttribute("class")}`
}

/**
 * Nearest ancestor that repeats among its siblings, like a result in a list.
 *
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
const ATTRS = ["aria-label", "aria-description", "alt", "title"]
const ATTR_SEL = ATTRS.map((a) => `[${a}]`).join(",")

/** @param {Element} e */
function attrText(e) {
    return ATTRS.map((a) => e.getAttribute(a) ?? "").join(" ")
}

/**
 * Attribute text inside a block that its own text does not show, like tooltips or alt.
 *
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
 *
 * @param {Element} el
 */
function blockOf(el) {
    let b = el
    while (b.parentElement && INLINE.test(getComputedStyle(b).display)) b = b.parentElement
    return b
}

/**
 * The unit to hide for a block.
 *
 * @param {Element} b
 */
function unitOf(b) {
    return rule ? (ruleUnit(b) ?? b) : (cardOf(b) ?? itemOf(b) ?? b)
}

// Text the scan never reads: already hidden, not shown, editable or code, and the text drawn
// over GitHub's search boxes.
const SKIP =
    "[data-hs],head,input,textarea,[contenteditable],script,style,code,pre,.styled-input-container"

/**
 * The unit to hide for a link: its rule unit or card, else the link with the wrappers around it
 * that hold nothing else.
 *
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
function scan(root) {
    // Blocks already checked in this pass, since text is often split by tags like <em>
    const judged = new Set()
    // Hide after the loops, so reading layout does not rerun after every change
    /** @type {[Element, Why][]} */
    const hits = []

    /**
     * Hide the unit around el if what its block shows is blocked.
     *
     * @param {Element} el
     */
    function check(el) {
        let b = blockOf(el)
        // A unit inside the block, like an inline list item, is judged on its own
        const inner = rule && el.closest(rule)
        if (inner && b.contains(inner)) b = inner
        if (judged.has(b)) return
        judged.add(b)

        // Never hide big containers.
        if (b === document.body || b === document.documentElement) return
        const text = textOf(b)
        if (text.length > MAX) return
        const lang = b.closest("[lang]")?.getAttribute("lang") ?? ""
        const hit = blocked(text, attrsIn(b, text), lang)
        const why = hit ? whyOf(hit) : marked(text) ? because("why_mark") : null
        if (!why) return
        const unit = rule && ruleUnit(el)

        // A block that holds units is a list; its units are judged on their own
        if (!unit && rule && b.querySelector(rule)) return
        hits.push([unit || unitOf(b), why])
    }

    // Links to blocked sites, other than the page's own
    const links = settings.rules.links ? [root, ...root.querySelectorAll("a[href]")] : []
    for (const a of links) {
        if (!(a instanceof HTMLAnchorElement) || a.hostname === location.hostname) continue
        if (isBlockedHost(a.hostname) && !a.closest("[data-hs]")) {
            hits.push([linkUnit(a), because("why_link", a.hostname)])
        }
    }

    if (settings.rules.text || genres.length) {
        // Only the text rule reads attributes; a share button named WeChat is no mention
        for (const e of settings.rules.text ? [root, ...root.querySelectorAll(ATTR_SEL)] : []) {
            if (HAN.test(attrText(e)) && !e.closest(SKIP)) check(e)
        }

        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        let n
        while ((n = /** @type {Text | null} */ (w.nextNode()))) {
            const el = n.parentElement
            if (!el || seen.has(el) || !(hinted(n.data) || marked(n.data))) continue
            if (el.closest(SKIP)) continue
            seen.add(el)
            check(el)
        }
    }

    for (const [unit, why] of hits) {
        own.add(unit)
        hide(unit, why)
    }
}

// Defaults until storage answers, so pages never flash content that should hide
let settings = DEFAULTS

// The settings the last scan hid by, besides the mode
let basis = ""

/**
 * What makes text Chinese that the settings hide, or null: the text rule is on, and Traditional is
 * not let through.
 *
 * @param {string} t
 * @param {string} [lang]
 */
function hidesChinese(t, lang = "") {
    if (!settings.rules.text) return null
    const hit = chineseHit(t, lang)
    return hit && !(settings.traditional && isTraditional(t, lang)) ? hit : null
}

/**
 * What makes a block's text with its attributes Chinese that the settings hide, or its text names
 * something they hide; null if neither.
 *
 * @param {string} text
 * @param {string} attrs
 * @param {string} lang
 */
function blocked(text, attrs, lang) {
    return hidesChinese(`${text} ${attrs}`, lang) ?? isName(text, genres)
}

/**
 * A cheap check before a text's block is judged: Han text or a name.
 *
 * @param {string} t
 */
function hinted(t) {
    return (settings.rules.text && HAN.test(t)) || mayName(t, genres)
}

/**
 * Whether the site's mark text hides this text whatever its language.
 *
 * @param {string} t
 */
function marked(t) {
    return Boolean(settings.rules.text && site?.mark?.test(t))
}

/**
 * Scan again if hiding was switched on or off or what to hide changed; relabel hidden items if the
 * mode changed.
 */
function apply() {
    ours = ourPage(location.href)
    const on = siteOn(settings, key) && !ours
    const was = mode
    genres = settings.names.on ? GENRES : []
    useNames(settings.names.off)
    const by = JSON.stringify([settings.traditional, settings.rules, settings.names])
    mode = siteMode(settings, key)
    if (on === active && by === basis) {
        if (mode !== was) document.querySelectorAll("[data-hs]").forEach((el) => hide(el))
        report()
        return
    }
    active = on
    basis = by

    document.querySelectorAll("[data-hs]").forEach(show)
    seen = new WeakSet()
    own = new WeakSet()
    if (active) scan(document.documentElement)
    shown = -1
    report()
}

// The count last sent to the background
let shown = -1

// The hidden items, but not those inside another hidden one
const ITEMS = "[data-hs]:not([data-hs] [data-hs])"

/** Tell the background if hiding is on and how many items are hidden, when it changed. */
function report() {
    const count = active && settings.badge ? document.querySelectorAll(ITEMS).length : 0

    // A tab still open after cnBlock reloaded can no longer reach the background
    if (count === shown || !api.runtime?.id) return
    shown = count
    api.runtime.sendMessage({ on: active, count }).catch(() => {})
}

// What the site scripts redo once the first settings come and after each change
/** @type {(() => void)[]} */
const afterSettings = []

async function reload() {
    settings = await loadSettings()
    apply()
    for (const fn of afterSettings) fn()
}

apply()
reload()
api.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.settings) reload()
})

/** @type {Set<Element>} */
let q = new Set()

// Rescan added nodes once per frame, since pages can change many times per frame
const rescan = perFrame(() => {
    const batch = q
    q = new Set()
    if (!active) return

    // A hidden unit that changed inside is shown and judged again, since pages reuse
    // elements for new items
    const units = new Set([...batch].map((el) => el.closest("[data-hs]")))
    for (const unit of units) {
        if (!unit || !own.has(unit)) continue
        own.delete(unit)
        show(unit)
        for (const e of [unit, ...unit.querySelectorAll("*")]) seen.delete(e)
        batch.add(unit)
    }
    batch.forEach(scan)
    report()
})

new MutationObserver((ms) => {
    // Pages like GitHub move in and out of cnBlock's own pages without a load
    if (ourPage(location.href) !== ours) apply()
    if (!active) return

    // Added or edited text is checked through its parent element
    for (const m of ms) {
        if (m.target instanceof Element && m.type === "attributes") q.add(m.target)
        if (m.type === "characterData" && m.target.parentElement) {
            seen.delete(m.target.parentElement)
            q.add(m.target.parentElement)
        }

        // A removed item leaves the list; a unit that lost text may have nothing to hide
        const gone =
            loggers.size > 0 &&
            [...m.removedNodes].some(
                (n) =>
                    n instanceof Element &&
                    (n.matches("[data-hs]") || n.querySelector("[data-hs]")),
            )
        if (gone) listChanged()
        if (m.removedNodes.length && m.target instanceof Element && m.target.closest("[data-hs]")) {
            q.add(m.target)
        }
        for (const n of m.addedNodes) {
            const el = n instanceof Element ? n : n.parentElement
            if (!el) continue
            if (el !== n) seen.delete(el)
            q.add(el)
        }
    }
    rescan()
}).observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ATTRS,
})

// Items last listed, so a row can point at its item
/** @type {Element[]} */
let listed = []

// Timers that hide peeked items again
/** @type {WeakMap<Element, number>} */
const peeks = new WeakMap()

// The item whose row the pointer is over in a list window
/** @type {Element | undefined} */
let hovered

/**
 * Shows a hidden item outlined: for a moment and scrolled into view on a click, or while the
 * pointer is over its row.
 *
 * @param {Element} el
 * @param {boolean} [scroll]
 */
function peek(el, scroll = true) {
    el.setAttribute("data-hs", "mark")
    el.removeAttribute("inert")
    el.setAttribute("data-hs-peek", "")
    if (!scroll) return
    el.scrollIntoView({ block: "center", behavior: "smooth" })
    clearTimeout(peeks.get(el))
    peeks.set(
        el,
        setTimeout(() => {
            peeks.delete(el)
            if (el !== hovered) unpeek(el)
        }, 3000),
    )
}

/**
 * Hides a peeked item again.
 *
 * @param {Element} el
 */
function unpeek(el) {
    el.removeAttribute("data-hs-peek")
    if (el.hasAttribute("data-hs")) hide(el)
}

/** Ends the peek of the hovered row's item, unless a click still shows it. */
function leave() {
    if (hovered && !peeks.has(hovered)) unpeek(hovered)
    hovered = undefined
}

// Tags whose text is code, not words
const CODE = "script,style,noscript,template"

/**
 * The start of an item's text for the list. A hidden item has no shown text, so its text nodes are
 * read, leaving out code.
 *
 * @param {Element} el
 */
function listText(el) {
    let text =
        el instanceof HTMLElement && el.checkVisibility({ visibilityProperty: true })
            ? el.innerText
            : ""
    if (!text) {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
            acceptNode: (n) =>
                n instanceof Element && n.matches(CODE)
                    ? NodeFilter.FILTER_REJECT
                    : NodeFilter.FILTER_ACCEPT,
        })
        for (let n; text.length < 300 && (n = walk.nextNode());) {
            if (n instanceof Text) text += n.data
        }
    }
    return text.replace(/\s+/g, " ").trim().slice(0, 120)
}

/** What this page hid and why. */
function hiddenList() {
    listed = active ? [...document.querySelectorAll(ITEMS)] : []
    return listed.map((el) => ({ why: reasons.get(el) ?? null, text: listText(el) }))
}

// The popup asks how many items this page hid
api.runtime.onMessage.addListener((msg, _, reply) => {
    if (msg.count) reply(active ? document.querySelectorAll(ITEMS).length : 0)
})

// A list window gets the list now and on each change, and asks to show an item
api.runtime.onConnect.addListener((port) => {
    if (port.name !== "hidden") return
    loggers.add(port)
    port.onDisconnect.addListener(() => {
        loggers.delete(port)
        leave()
    })
    port.onMessage.addListener((msg) => {
        if (msg.leave) return leave()
        const el = listed[msg.peek ?? msg.hover]
        if (!el?.isConnected) return
        if (msg.hover !== undefined) {
            leave()
            hovered = el
        }
        peek(el, msg.peek !== undefined)
    })
    const msg = listMessage()
    lastList = JSON.stringify(msg)
    port.postMessage(msg)
})
