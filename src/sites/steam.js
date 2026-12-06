// Hides Steam games whose developer or publisher is a China-based studio.
// Steam shows no developer on its cards, so with the Steam lookup on, each game's names are
// fetched once and cached.
;(() => {
    // Cards: most carry the app id; the newer front page sections are a link with a picture,
    // or a linkless slot in a scroller, whose app id is only in the picture's address.
    const CARD =
        '[data-ds-appid],a[href*="/app/"]:has(img),' +
        '.vt-scrollable > :not(:has(a)):has(img[src*="/steam/apps/"])'

    // Wait this long (ms) after Steam answers "too many requests".
    const PAUSE = 5 * 60 * 1000

    // Requests in flight at once.
    const PARALLEL = 2

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cnBlock steam]", ...args)

    /** @typedef {{ names: string[]; t: number }} App */

    /** @type {{ apps: Record<string, App> }} */
    const db = { apps: {} }
    const cache = lookupCache("steam", db)

    // Cards whose game is by a blocked studio, with the studio
    /** @type {WeakMap<Element, Hit>} */
    const bad = new WeakMap()

    const lookupOn = () => mayLookUp("steam")

    /**
     * The app id of a card, from its attribute, link or picture; empty for bundles.
     *
     * @param {HTMLElement} card
     */
    const idOf = (card) =>
        /^\d+$/.exec(card.dataset.dsAppid ?? "")?.[0] ??
        /\/app\/(\d+)/.exec(card.getAttribute("href") ?? "")?.[1] ??
        /\/steam\/apps\/(\d+)\//.exec(card.querySelector("img")?.src ?? "")?.[1] ??
        ""

    /**
     * The developer and publisher names of a game, from the cache or Steam.
     *
     * @param {string} id
     */
    const namesOf = (id) => fresh(db.apps[id])?.names ?? readNames(id)

    const readNames = sharedLookup(async (id) => {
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
    })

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
            const hit = fresh(db.apps[idOf(card)])
            const studio = bad.get(card) ?? (hit && isStudio(hit.names))
            if (studio) hide(card.closest(ROW) ?? card, whyOf(studio))
        }

        const page = document.querySelector(PAGE)
        const names = [...document.querySelectorAll(PAGE_NAMES)].map((a) => a.textContent ?? "")
        const studio = page && isStudio(names)
        if (studio) hide(/** @type {Element} */ (page), whyOf(studio))
    }

    /** @param {HTMLElement} card */
    async function judge(card) {
        const names = await namesOf(idOf(card))
        cache.save()

        log("card", idOf(card), names)
        const studio = isStudio(names)
        if (!studio) return
        bad.set(card, studio)
        refresh()
    }

    const queue = lookupQueue({
        run: judge,
        on: lookupOn,
        parallel: PARALLEL,
        pause: PAUSE,
        log,
    })

    // Judge a card by its game's developer and publisher when it is about to be seen
    watchCards({
        cards: CARD,
        // Bundles have no app id, and a card inside another card is skipped
        ready: (card) => Boolean(idOf(card)) && !card.parentElement?.closest(CARD),
        near: (card) => lookupOn() && queue.add(card),
        refresh,
        start: cache.loaded,
    })
})()
