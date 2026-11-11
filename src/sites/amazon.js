// Hides Amazon products (search results, carousels, deals, product pages) made by
// China-based brands or sold by sellers based in China.
// The seller details are read from the seller page and cached in storage.local.
;(() => {
    // What to hide: a search result, a carousel, category or deals page card, or a product page.
    const CARD = [
        '[data-component-type="s-search-result"]',
        "li.a-carousel-card",
        "li.octopus-pc-item",
        "div.puis-card-container",
        '[data-testid="product-card"]',
        "#dp-container",
    ].join(",")
    const COUNTRIES = new Set(["CN"])

    // A phone number with the calling code of China.
    const PHONE = /\+\s?86[\s-]?\d/

    // A company name ending in 有限公司 written in pinyin, like "youxiangongsi".
    const PINYIN_COMPANY = /you\s*xian\s*(?:ze\s*ren\s*)?gong\s*si/i

    // A Chinese unified social credit code, like "91440118MAEXR6R16A".
    const CREDIT_CODE = /^[0-9A-Y][1-9]\d{6}[0-9A-HJ-NP-RTUWXY]{10}$/

    // Cached seller countries stay valid this long (ms).
    const KEEP = 30 * 24 * 3600 * 1000

    // Wait this long (ms) after Amazon asks for a captcha.
    const PAUSE = 10 * 60 * 1000

    // Requests in flight at once.
    const PARALLEL = 4

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cBlock amazon]", ...args)

    /** @typedef {{ cc: string, tel?: boolean, zh?: boolean, t: number }} Seller */

    /** @type {{ sellers: Record<string, Seller>, asins: Record<string, string> }} */
    let db = { sellers: {}, asins: {} }

    // Cards whose seller is in a blocked country.
    const bad = new WeakSet()

    // Cards already handed to the queue.
    const queued = new WeakSet()

    /** @type {HTMLElement[]} */
    const todo = []
    let running = 0
    let pausedUntil = 0
    let saveTimer = 0

    /** Save the cache shortly after the last change. */
    function save() {
        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => api.storage.local.set({ amazon: db }), 1000)
    }

    /**
     * Fetch a page of this site and parse it; fails if Amazon asks for a captcha.
     * @param {string} url
     */
    async function page(url) {
        const res = await fetch(url, { credentials: "same-origin" })
        const text = await res.text()
        if (!res.ok || text.includes("validateCaptcha")) {
            throw new Error(`blocked ${res.status} ${url}`)
        }
        return new DOMParser().parseFromString(text, "text/html")
    }

    /**
     * The seller id of a product from its offers panel, or an empty string when Amazon
     * sells it itself.
     * @param {string} asin
     */
    async function sellerOf(asin) {
        if (asin in db.asins) return db.asins[asin]

        // The offers panel is far smaller than the product page and has the main offer.
        const doc = await page(`/gp/product/ajax/aodAjaxMain/ref=aod_ext?asin=${asin}&pc=dp`)
        const link = doc.querySelector('#aod-pinned-offer a[href*="seller="]')
        const href = link?.getAttribute("href") ?? ""
        const id = new URL(href, location.origin).searchParams.get("seller") ?? ""

        log("seller of", asin, "is", id || "(none)")
        db.asins[asin] = id
        return id
    }

    /**
     * What a seller page says: the country code and whether the phone is Chinese.
     * @param {string} id
     */
    async function infoOf(id) {
        const hit = db.sellers[id]
        if (hit && hit.zh !== undefined && Date.now() - hit.t < KEEP) return hit

        // Cards of one seller asking together share a single request.
        let lookup = lookups.get(id)
        if (!lookup) {
            lookup = readInfo(id).finally(() => lookups.delete(id))
            lookups.set(id, lookup)
        }
        return lookup
    }

    /** @type {Map<string, Promise<Seller>>} */
    const lookups = new Map()

    /** @param {string} id */
    async function readInfo(id) {
        const doc = await page(`/sp?seller=${id}`)
        const lines = doc.querySelectorAll("#page-section-detail-seller-info .indent-left")
        const texts = [...lines].map((e) => e.textContent?.trim() ?? "")
        const cc = texts.filter((t) => /^[A-Z]{2}$/.test(t)).pop() ?? ""

        // Phone numbers in the seller details and the customer service line
        const phones = doc.querySelectorAll(
            "#seller-contact-phone,#page-section-detail-seller-info",
        )
        const tel = [...phones].some((e) => PHONE.test(e.textContent ?? ""))

        // Each detail line is a bold label, like "Business Name:", and then its value
        const rows = Object.fromEntries(
            [...doc.querySelectorAll("#page-section-detail-seller-info .a-text-bold")].map((e) => [
                e.textContent?.trim().replace(/\s*[:：]$/, "") ?? "",
                e.nextElementSibling?.textContent?.trim() ?? "",
            ]),
        )

        // The person in charge (Japan only), the company and its register number (UK only)
        const name = rows["運営責任者名"] ?? ""
        const company = rows["販売業者"] ?? rows["Business Name"] ?? ""
        const code = rows["Trade Register Number"] ?? ""
        const zh =
            isPinyinName(name) ||
            isChinese(name) ||
            isChinese(company) ||
            PINYIN_COMPANY.test(company) ||
            CREDIT_CODE.test(code)

        log("seller", id, "country", cc || "(none)", "phone", tel, "zh", zh, rows, texts)
        return (db.sellers[id] = { cc, tel, zh, t: Date.now() })
    }

    // Regions where Chinese names are normal, so a name alone does not count
    const ALLOWED_REGIONS = new Set(["TW", "HK", "MO"])

    /**
     * Whether a seller is registered or reachable in China, or run or named like one
     * outside the allowed regions.
     * @param {Seller} seller
     */
    const blocked = (seller) =>
        COUNTRIES.has(seller.cc) ||
        Boolean(seller.tel || (seller.zh && !ALLOWED_REGIONS.has(seller.cc)))

    /**
     * Whether a seller id is already cached as blocked, so no queue or request is needed.
     * @param {string} id
     */
    function knownBlocked(id) {
        const seller = db.sellers[id]
        return Boolean(seller) && Date.now() - seller.t < KEEP && blocked(seller)
    }

    // The sidebar filter items for sellers (id in the item id) and for brands (name only).
    const FACETS = '#s-refinements li[id^="p_6/"],#s-refinements li[id^="p_123/"]'

    /** Hide the cards and sidebar items judged bad, if hiding is on. */
    function refresh() {
        if (!active) return
        for (const card of document.querySelectorAll(CARD)) {
            if (!(card instanceof HTMLElement)) continue
            const id = merchantOf(card) || (db.asins[asinOf(card)] ?? "")
            if (bad.has(card) || knownBlocked(id)) hide(card)
        }

        // A search widget (ad banner, carousel) whose cards are all hidden is empty
        for (const widget of document.querySelectorAll(".s-main-slot > [data-cel-widget]")) {
            const cards = [...widget.querySelectorAll(CARD)]
            if (cards.length && cards.every((c) => c.closest("[data-hs]"))) hide(widget)
        }

        for (const item of document.querySelectorAll(FACETS)) {
            const [kind, id = ""] = item.id.split("/")
            if (kind === "p_6" ? knownBlocked(id) : isBrand(item.textContent ?? "")) hide(item)
        }

        // The deals page lists its brands in a checkbox inside a wrapper per item.
        for (const item of document.querySelectorAll('[data-testid^="filter-brands-"]')) {
            if (isBrand(item.textContent ?? "")) hide(item.parentElement ?? item)
        }
    }

    /**
     * The product id of a card: the page address for a product page, else its own.
     * @param {HTMLElement} card
     */
    function asinOf(card) {
        if (card.id === "dp-container") {
            return /\/(?:dp|gp\/product)\/([A-Z0-9]{10})/.exec(location.pathname)?.[1] ?? ""
        }

        // Sponsored links hide the address inside an encoded parameter.
        const href = card.querySelector('a[href*="dp"]')?.getAttribute("href") ?? ""
        const link = /(?:\/|%2F)dp(?:\/|%2F)([A-Z0-9]{10})/.exec(href)?.[1]
        return (
            card.dataset.asin ||
            card.querySelector("[data-asin]")?.getAttribute("data-asin") ||
            link ||
            ""
        )
    }

    /**
     * The words that name a card's product: its title, else all its text.
     * @param {HTMLElement} card
     */
    function titleOf(card) {
        if (card.id === "dp-container") {
            const names = card.querySelectorAll("#productTitle,#bylineInfo")
            return [...names].map((e) => e.textContent).join(" ")
        }
        return card.querySelector("h2")?.textContent || card.textContent || ""
    }

    /**
     * The seller id a search card carries for its own product's offer, if any.
     * @param {HTMLElement} card
     */
    function merchantOf(card) {
        const asin = asinOf(card)
        if (!asin || card.id === "dp-container") return ""

        // Only the offer of this card's product counts, not another product inside it.
        const offer = card.querySelector(
            `[data-csa-c-merchant-id][data-csa-c-item-id="${CSS.escape(asin)}"]`,
        )
        return offer?.getAttribute("data-csa-c-merchant-id") ?? ""
    }

    /** @param {HTMLElement} card */
    async function judge(card) {
        // The title may have been filled in since the card was queued.
        if (isBrand(titleOf(card))) {
            bad.add(card)
            refresh()
            return
        }

        const asin = asinOf(card)
        const id = merchantOf(card) || (asin ? await sellerOf(asin) : "")
        const seller = id ? await infoOf(id) : null
        save()

        log("card", asin, "seller", id || "(none)", seller)
        if (!seller || !blocked(seller)) return
        bad.add(card)
        refresh()
    }

    /** Start queued cards while there is room. */
    function pump() {
        while (running < PARALLEL && todo.length && Date.now() >= pausedUntil) {
            const card = /** @type {HTMLElement} */ (todo.shift())
            running++

            judge(card)
                .catch((e) => {
                    log("failed", e)
                    if (!String(e).includes("blocked")) return
                    todo.unshift(card)
                    pausedUntil = Date.now() + PAUSE
                    setTimeout(pump, PAUSE)
                })
                .finally(() => {
                    running--
                    pump()
                })
        }
    }

    // Judge a card only when it is about to be seen, since product pages are big.
    const seenSoon = new IntersectionObserver(
        (entries) => {
            for (const e of entries) {
                if (!e.isIntersecting) continue
                seenSoon.unobserve(e.target)
                todo.push(/** @type {HTMLElement} */ (e.target))
            }
            pump()
        },
        { rootMargin: "800px" },
    )

    /** Judge every new card by its brand, else by its seller. */
    function scanCards() {
        if (!active) return
        for (const card of document.querySelectorAll(CARD)) {
            if (queued.has(card) || !(card instanceof HTMLElement)) continue

            // Skip a card inside another card, except inside a product page.
            const outer = card.parentElement?.closest(CARD)
            if (outer && outer.id !== "dp-container") continue

            // A product page gets judged once its title is on the page.
            if (card.id === "dp-container" && !card.querySelector("#productTitle")) continue

            // A card with no text is still loading: look again on the next change.
            const title = titleOf(card)
            if (!title.trim()) continue
            queued.add(card)

            if (isBrand(title)) {
                log("brand in title:", title.trim().slice(0, 60))
                bad.add(card)
            } else {
                seenSoon.observe(card)
            }
        }
        refresh()
    }

    let waiting = false

    // Look for new cards once per frame, since the page changes often.
    new MutationObserver(() => {
        if (waiting) return
        waiting = true
        requestAnimationFrame(() => {
            waiting = false
            scanCards()
        })
    }).observe(document.documentElement, { childList: true, subtree: true })

    // Scan again after the settings change, as content.js shows all hidden items then
    api.storage.onChanged.addListener((changes) => {
        if (changes.settings) setTimeout(scanCards, 100)
    })

    api.storage.local.get("amazon").then((saved) => {
        db = { ...db, .../** @type {Partial<typeof db> | undefined} */ (saved.amazon) }
        log("loaded", Object.keys(db.sellers).length, "sellers")
        scanCards()
    })
})()
