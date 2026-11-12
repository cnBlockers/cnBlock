// Hides Pixiv works by artists whose profile region is China.
// A card shows no region, so each artist's profile is fetched once and cached.
;(() => {
    // A work card: a list item with a link to the work and one to its artist
    const CARD = 'li:has(a[href*="/artworks/"]):has(a[href^="/users/"]):not(:has(li))'

    // Region code to hide
    const CHINA = new Set(["CN"])

    // Wait this long (ms) after an error.
    const PAUSE = 5 * 60 * 1000

    // Requests in flight at once.
    const PARALLEL = 4

    // A request starts this long (ms) after the last one, plus up to as much again at random.
    const GAP = 100

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cBlock pixiv]", ...args)

    /** @typedef {{ region: string; t: number }} User */

    /** @type {{ users: Record<string, User> }} */
    const db = { users: {} }
    const cache = lookupCache("pixiv", db)

    /** Whether lookups and their hiding are on. */
    const on = () => active && settings.rules.pixiv

    /**
     * The artist's id of a card.
     *
     * @param {Element} card
     */
    const authorOf = (card) =>
        /^\/users\/(\d+)/.exec(
            card.querySelector('a[href^="/users/"]')?.getAttribute("href") ?? "",
        )?.[1] ?? ""

    /** @param {string} id */
    async function judge(id) {
        const res = await fetch(`/ajax/user/${id}?full=1`, { credentials: "same-origin" })

        // A deleted artist answers 404 for good, so cache it as no region
        if (!res.ok && res.status !== 404) throw new Error(`status ${res.status} for ${id}`)

        // The region is empty when the artist has not set one
        const region = res.ok ? String((await res.json()).body?.region?.region ?? "") : ""
        log("user", id, region)
        db.users[id] = { region, t: Date.now() }
        cache.save()
        refresh()
    }

    const queue = lookupQueue({ run: judge, on, parallel: PARALLEL, pause: PAUSE, gap: GAP, log })

    /** Hide the cards whose artist is known to be in China. */
    function refresh() {
        if (!on()) return
        for (const card of document.querySelectorAll(CARD)) {
            const user = fresh(db.users[authorOf(card)])
            if (user && CHINA.has(user.region) && !card.hasAttribute("data-hs")) hide(card)
        }
    }

    // Look up an artist when a card is about to be seen; cards on screen while the rule
    // was off get looked up once it is on, as all cards are watched again then
    watchCards({
        cards: CARD,
        on,
        near(card) {
            // Cards content.js already hid need no lookup
            const id = authorOf(card)
            if (id && !card.closest("[data-hs]") && !fresh(db.users[id])) queue.add(id)
        },
        refresh,
        start: cache.loaded,
    })
})()
