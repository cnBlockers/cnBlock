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

    // A phone number with the calling code of China.
    const PHONE = /\+\s?86[\s-]?\d[\d\s-]*\d/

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
    const log = (...args) => DEBUG && console.debug("[cnBlock amazon]", ...args)

    /**
     * A seller page's country code, its Chinese phone number, its name written like a Chinese one
     * and its Chinese register number; empty when the page has none.
     *
     * @typedef {{ cc: string; tel: string; name: string; code: string; t: number }} Seller
     */

    // Sellers by id, and each product's seller id by ASIN
    /**
     * @type {{
     *     sellers: Record<string, Seller>
     *     asins: Record<string, { id: string; t: number }>
     * }}
     */
    const db = { sellers: {}, asins: {} }
    const cache = lookupCache("amazon", db)

    // Cards whose seller is blocked, with why
    /** @type {WeakMap<Element, Why>} */
    const bad = new WeakMap()

    // Each card's title and the brand it names, for the name checks they were judged by
    /** @type {WeakMap<Element, { title: string; why: Hit | null }>} */
    let brands = new WeakMap()
    let brandChecks = NAMES

    /**
     * Why a card's title names a listed brand, or null; judged again when its title or the names
     * turned off change.
     *
     * @param {HTMLElement} card
     */
    function brandOf(card) {
        if (brandChecks !== NAMES) {
            brands = new WeakMap()
            brandChecks = NAMES
        }
        const title = titleOf(card)
        const hit = brands.get(card)
        if (hit?.title === title) return hit.why
        const why = isBrand(title)
        brands.set(card, { title, why })
        return why
    }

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
    function infoOf(id) {
        const hit = fresh(db.sellers[id])
        return hit && hit.code !== undefined ? hit : readInfo(id)
    }

    const readInfo = sharedLookup(async (id) => {
        const doc = await page(`/sp?seller=${id}`)
        const lines = doc.querySelectorAll("#page-section-detail-seller-info .indent-left")
        const texts = [...lines].map((e) => e.textContent?.trim() ?? "")
        const cc = texts.filter((t) => /^[A-Z]{2}$/.test(t)).pop() ?? ""

        // Phone numbers in the seller details and the customer service line
        const phones = doc.querySelectorAll(
            "#seller-contact-phone,#page-section-detail-seller-info",
        )
        const tel = [...phones].map((e) => PHONE.exec(e.textContent ?? "")?.[0]).find(Boolean)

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
        const zhName =
            isPinyinName(name) || isChinese(name)
                ? name
                : isChinese(company) || PINYIN_COMPANY.test(company)
                  ? company
                  : ""
        const seller = {
            cc,
            tel: tel?.trim() ?? "",
            name: zhName,
            code: CREDIT_CODE.test(code) ? code : "",
            t: Date.now(),
        }
        log("seller", id, seller, rows, texts)
        return (db.sellers[id] = seller)
    })

    // Regions where Chinese names are normal, so a name alone does not count
    const ALLOWED_REGIONS = new Set(["TW", "HK", "MO"])

    /**
     * Why a seller is blocked, or null: it is registered or reachable in China, or named or
     * registered like a Chinese company outside the allowed regions.
     *
     * @param {Seller} seller
     * @param {string} id
     * @returns {Why | null}
     */
    function sellerWhy(seller, id) {
        const link = `${location.origin}/sp?seller=${id}`
        if (seller.cc === "CN") return because("why_sellerAddress", countryName("CN"), { link })
        if (seller.tel) return because("why_sellerPhone", seller.tel, { link })
        if (ALLOWED_REGIONS.has(seller.cc)) return null
        if (seller.name) return because("why_sellerName", seller.name, { link })
        return seller.code ? because("why_sellerCode", seller.code, { link }) : null
    }

    /**
     * Why a seller id is already cached as blocked, so no queue or request is needed, or null.
     *
     * @param {string} id
     */
    function knownWhy(id) {
        const seller = fresh(db.sellers[id])
        return seller?.code !== undefined ? sellerWhy(seller, id) : null
    }

    // The sidebar filter items for sellers (id in the item id) and for brands (name only).
    const FACETS = '#s-refinements li[id^="p_6/"],#s-refinements li[id^="p_123/"]'

    /** Hide the cards and sidebar items judged bad, if hiding is on. */
    function refresh() {
        if (!active) return
        for (const card of document.querySelectorAll(CARD)) {
            if (!(card instanceof HTMLElement)) continue
            const id = merchantOf(card) || (db.asins[asinOf(card)]?.id ?? "")
            const brand = brandOf(card)
            const why = brand ? whyOf(brand) : (bad.get(card) ?? knownWhy(id))
            if (why) hide(card, why)
        }

        // A search widget (a result, ad banner or carousel) whose cards are all hidden is empty,
        // so it hides too, for its first card's reason; a result is often a card itself,
        // already hidden for its own reason
        for (const widget of document.querySelectorAll(".s-main-slot > [data-cel-widget]")) {
            const cards = [...widget.querySelectorAll(CARD)]
            if (widget.hasAttribute("data-hs") || !cards.length) continue
            const hidden = cards.map((c) => c.closest("[data-hs]"))
            if (!hidden.every(Boolean)) continue
            hide(widget, hidden.map((h) => (h ? reasons.get(h) : undefined)).find(Boolean))
        }

        for (const item of document.querySelectorAll(FACETS)) {
            const [kind, id = ""] = item.id.split("/")
            const brand = kind === "p_6" ? null : isBrand(item.textContent ?? "")
            const why = kind === "p_6" ? knownWhy(id) : brand && whyOf(brand)
            if (why) hide(item, why)
        }

        // The deals page lists its brands in a checkbox inside a wrapper per item.
        for (const item of document.querySelectorAll('[data-testid^="filter-brands-"]')) {
            const brand = isBrand(item.textContent ?? "")
            if (brand) hide(item.parentElement ?? item, whyOf(brand))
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
        if (brandOf(card)) return refresh()

        const asin = asinOf(card)
        const id = merchantOf(card) || (asin ? await sellerOf(asin) : "")
        const seller = id ? await infoOf(id) : null
        cache.save()

        log("card", asin, "seller", id || "(none)", seller)
        const why = seller && sellerWhy(seller, id)
        if (!why) return
        bad.set(card, why)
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
     * Whether a card can be judged yet.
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
        return Boolean(titleOf(card).trim())
    }

    // Judge a card by its seller only when it is about to be seen, since the pages are big
    watchCards({
        cards: CARD,
        ready,
        near(card) {
            if (lookupOn() && !bad.has(card) && !brandOf(card)) queue.add(card)
        },
        refresh,
        start: cache.loaded,
    })
})()
