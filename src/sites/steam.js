// Hides Steam games whose developer or publisher is a China-based studio.
// Steam shows no developer on its cards, so each game's names are fetched once and cached.
;(() => {
    // Cards: most carry the app id; the newer front page sections are a link with a picture,
    // or a linkless slot in a scroller, whose app id is only in the picture's address.
    const CARD =
        '[data-ds-appid],a[href*="/app/"]:has(img),' +
        '.vt-scrollable > :not(:has(a)):has(img[src*="/steam/apps/"])'

    // Cached names stay valid this long (ms).
    const KEEP = 30 * 24 * 3600 * 1000

    // Wait this long (ms) after Steam answers "too many requests".
    const PAUSE = 5 * 60 * 1000

    // Requests in flight at once.
    const PARALLEL = 2

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cBlock steam]", ...args)

    /** @typedef {{ names: string[], t: number }} App */

    /** @type {{ apps: Record<string, App> }} */
    let db = { apps: {} }

    // Cards whose game is by a blocked studio.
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
        saveTimer = setTimeout(() => api.storage.local.set({ steam: db }), 1000)
    }

    /**
     * The app id of a card, from its attribute, link or picture; empty for bundles.
     * @param {HTMLElement} card
     */
    const idOf = (card) =>
        /^\d+$/.exec(card.dataset.dsAppid ?? "")?.[0] ??
        /\/app\/(\d+)/.exec(card.getAttribute("href") ?? "")?.[1] ??
        /\/steam\/apps\/(\d+)\//.exec(card.querySelector("img")?.src ?? "")?.[1] ??
        ""

    /** @type {Map<string, Promise<string[]>>} */
    const lookups = new Map()

    /**
     * The developer and publisher names of a game, from the cache or Steam.
     * @param {string} id
     */
    async function namesOf(id) {
        const hit = db.apps[id]
        if (hit && Date.now() - hit.t < KEEP) return hit.names

        // Cards of one game asking together share a single request.
        let lookup = lookups.get(id)
        if (!lookup) {
            lookup = readNames(id).finally(() => lookups.delete(id))
            lookups.set(id, lookup)
        }
        return lookup
    }

    /** @param {string} id */
    async function readNames(id) {
        const res = await fetch(`/api/appdetails?appids=${id}&l=english`, {
            credentials: "same-origin",
        })
        if (!res.ok) throw new Error(`blocked ${res.status} ${id}`)

        // A game Steam hides in this region answers success false: keep it as no names.
        const data = (await res.json())[id]?.data
        const names = [...(data?.developers ?? []), ...(data?.publishers ?? [])]

        log("names of", id, names)
        db.apps[id] = { names, t: Date.now() }
        return names
    }

    // On curator pages a card sits in a row or slide with the curator's text; hide all of it.
    const ROW = ".recommendation,.curator_featured .capsule"

    // A game's own page, which lists its developer and publisher, so it needs no request.
    const PAGE = ".game_page_background"
    // Links are a search (?developer=), a studio page (/developer/) or a curator (/curator/)
    const PAGE_NAMES = '.dev_row a:not([href*="franchise="])'

    /** Hide the cards judged bad, or cached as bad, and the game page if it is bad. */
    function refresh() {
        if (!active) return
        for (const card of document.querySelectorAll(CARD)) {
            if (!(card instanceof HTMLElement)) continue
            const hit = db.apps[idOf(card)]
            if (bad.has(card) || (hit && isStudio(hit.names))) hide(card.closest(ROW) ?? card)
        }

        const page = document.querySelector(PAGE)
        const names = [...document.querySelectorAll(PAGE_NAMES)].map((a) => a.textContent ?? "")
        if (page && isStudio(names)) hide(page)
    }

    /** @param {HTMLElement} card */
    async function judge(card) {
        const names = await namesOf(idOf(card))
        save()

        log("card", idOf(card), names)
        if (!isStudio(names)) return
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

    // Judge a card only when it is about to be seen, since lists load more on scroll.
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

    /** Judge every new card by its game's developer and publisher. */
    function scanCards() {
        if (!active) return
        for (const card of document.querySelectorAll(CARD)) {
            if (queued.has(card) || !(card instanceof HTMLElement) || !idOf(card)) continue

            // Skip a card inside another card.
            if (card.parentElement?.closest(CARD)) continue
            queued.add(card)
            seenSoon.observe(card)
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

    api.storage.local.get("steam").then((saved) => {
        db = { ...db, .../** @type {Partial<typeof db> | undefined} */ (saved.steam) }
        log("loaded", Object.keys(db.apps).length, "games")
        scanCards()
    })
})()
