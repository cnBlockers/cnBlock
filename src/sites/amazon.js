// Hides Amazon products (search results, carousels, deals, product pages) made by
// China-based brands or sold by sellers based in China.
// With the Amazon lookup on, seller details are read from the seller page and cached in
// storage.local.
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

    // Wait this long (ms) after Amazon asks for a captcha.
    const PAUSE = 10 * 60 * 1000

    // Requests in flight at once.
    const PARALLEL = 4

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cBlock amazon]", ...args)

    /** @typedef {{ cc: string; tel?: boolean; zh?: boolean; t: number }} Seller */

    // Sellers by id, and each product's seller id by ASIN
    /**
     * @type {{
     *     sellers: Record<string, Seller>
     *     asins: Record<string, { id: string; t: number }>
     * }}
     */
    const db = { sellers: {}, asins: {} }
    const cache = lookupCache("amazon", db)

    // Cards whose seller is in a blocked country.
    const bad = new WeakSet()

    const lookupOn = () => mayLookUp("amazon")

    /**
     * Fetch a page of this site and parse it; fails if Amazon asks for a captcha.
     *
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
     * The seller id of a product from its offers panel, or an empty string when Amazon sells it
     * itself.
     *
     * @param {string} asin
     */
    async function sellerOf(asin) {
        const hit = fresh(db.asins[asin])
        if (hit) return hit.id

        // The offers panel is far smaller than the product page and has the main offer.
        const doc = await page(`/gp/product/ajax/aodAjaxMain/ref=aod_ext?asin=${asin}&pc=dp`)
        const offer = doc.querySelector("#aod-pinned-offer")
        const href = offer?.querySelector('a[href*="seller="]')?.getAttribute("href") ?? ""
        const id = new URL(href, location.origin).searchParams.get("seller") ?? ""

        // A panel with no main offer says nothing about the seller, so it is not cached
        log("seller of", asin, "is", id || "(none)")
        if (offer) db.asins[asin] = { id, t: Date.now() }
        return id
    }

    /**
     * What a seller page says: the country code and whether the phone is Chinese.
     *
     * @param {string} id
     */
    async function infoOf(id) {
        const hit = fresh(db.sellers[id])
        if (hit && hit.zh !== undefined) return hit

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
     * Whether a seller is registered or reachable in China, or run or named like one outside the
     * allowed regions.
     *
     * @param {Seller} seller
     */
    const blocked = (seller) =>
        COUNTRIES.has(seller.cc) ||
        Boolean(seller.tel || (seller.zh && !ALLOWED_REGIONS.has(seller.cc)))

    /**
     * Whether a seller id is already cached as blocked, so no queue or request is needed.
     *
     * @param {string} id
     */
    function knownBlocked(id) {
        const seller = fresh(db.sellers[id])
        return Boolean(seller && blocked(seller))
    }

    // The sidebar filter items for sellers (id in the item id) and for brands (name only).
    const FACETS = '#s-refinements li[id^="p_6/"],#s-refinements li[id^="p_123/"]'

    /** Hide the cards and sidebar items judged bad, if hiding is on. */
    function refresh() {
        if (!active) return
        for (const card of document.querySelectorAll(CARD)) {
            if (!(card instanceof HTMLElement)) continue
            const id = merchantOf(card) || (db.asins[asinOf(card)]?.id ?? "")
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
     *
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
     *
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
     *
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
        cache.save()

        log("card", asin, "seller", id || "(none)", seller)
        if (!seller || !blocked(seller)) return
        bad.add(card)
        refresh()
    }

    // A captcha fails a lookup, which pauses them all
    const queue = lookupQueue({
        run: judge,
        on: lookupOn,
        parallel: PARALLEL,
        pause: PAUSE,
        log,
    })

    /**
     * Whether a card can be judged yet; one with a brand in its title is judged bad here.
     *
     * @param {HTMLElement} card
     */
    function ready(card) {
        // Skip a card inside another card, except inside a product page.
        const outer = card.parentElement?.closest(CARD)
        if (outer && outer.id !== "dp-container") return false

        // A product page gets judged once its title is on the page.
        if (card.id === "dp-container" && !card.querySelector("#productTitle")) return false

        // A card with no text is still loading: look again on the next change.
        const title = titleOf(card)
        if (!title.trim()) return false

        if (isBrand(title)) {
            log("brand in title:", title.trim().slice(0, 60))
            bad.add(card)
        }
        return true
    }

    // Judge a card by its seller only when it is about to be seen, since the pages are big
    watchCards({
        cards: CARD,
        on: () => active,
        ready,
        near(card) {
            if (lookupOn() && !bad.has(card)) queue.add(card)
        },
        refresh,
        start: cache.loaded,
    })
})()
