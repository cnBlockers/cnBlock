// Hides Pixiv works by artists whose profile region is China.
// A card shows no region, so each artist's profile is fetched once and cached.
;(() => {
    // A work card: a list item with a link to the work and one to its artist
    const CARD = 'li:has(a[href*="/artworks/"]):has(a[href^="/users/"]):not(:has(li))'

    // Region code to hide
    const CHINA = new Set(["CN"])

    // Cached answers stay valid this long (ms).
    const KEEP = 30 * 24 * 3600 * 1000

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

    /** @typedef {{ region: string, t: number }} User */

    /** @type {{ users: Record<string, User> }} */
    let db = { users: {} }

    // Cards already handed to the observer.
    let queued = new WeakSet()

    /** @type {string[]} */
    const todo = []

    // Artists being looked up now.
    /** @type {Set<string>} */
    const busy = new Set()
    let pausedUntil = 0
    let nextAt = 0
    let saveTimer = 0
    let wakeTimer = 0

    /** Save the cache shortly after the last change. */
    function save() {
        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => api.storage.local.set({ pixiv: db }), 1000)
    }

    /** Whether lookups and their hiding are on. */
    const on = () => active && settings.rules.pixiv

    /**
     * The artist's id of a card.
     * @param {Element} card
     */
    const authorOf = (card) =>
        /^\/users\/(\d+)/.exec(
            card.querySelector('a[href^="/users/"]')?.getAttribute("href") ?? "",
        )?.[1] ?? ""

    /**
     * The cached answer for an artist, if still fresh.
     * @param {string} id
     */
    function userOf(id) {
        const hit = db.users[id]
        return hit && Date.now() - hit.t < KEEP ? hit : undefined
    }

    /** @param {string} id */
    async function judge(id) {
        const res = await fetch(`/ajax/user/${id}?full=1`, { credentials: "same-origin" })

        // A deleted artist answers 404 for good, so cache it as no region
        if (!res.ok && res.status !== 404) throw new Error(`status ${res.status} for ${id}`)

        // The region is empty when the artist has not set one
        const region = res.ok ? String((await res.json()).body?.region?.region ?? "") : ""
        log("user", id, region)
        db.users[id] = { region, t: Date.now() }
        save()
        refresh()
    }

    /** Start queued artists while there is room, spaced and not during a pause. */
    function pump() {
        clearTimeout(wakeTimer)
        while (on() && busy.size < PARALLEL && todo.length) {
            const wait = Math.max(pausedUntil, nextAt) - Date.now()
            if (wait > 0) {
                wakeTimer = setTimeout(pump, wait)
                return
            }
            nextAt = Date.now() + GAP + Math.random() * GAP

            const id = /** @type {string} */ (todo.shift())
            busy.add(id)
            judge(id)
                .catch((e) => {
                    log("failed", e)
                    todo.unshift(id)
                    pausedUntil = Date.now() + PAUSE
                })
                .finally(() => {
                    busy.delete(id)
                    pump()
                })
        }
    }

    /** Hide the cards whose artist is known to be in China. */
    function refresh() {
        if (!on()) return
        for (const card of document.querySelectorAll(CARD)) {
            const user = userOf(authorOf(card))
            if (user && CHINA.has(user.region) && !card.hasAttribute("data-hs")) hide(card)
        }
    }

    // Look up an artist only when the card is about to be seen, since lists load more on scroll.
    const seenSoon = new IntersectionObserver(
        (entries) => {
            if (!on()) return
            for (const e of entries) {
                if (!e.isIntersecting) continue
                seenSoon.unobserve(e.target)

                // Cards content.js already hid need no lookup
                const id = authorOf(e.target)
                if (e.target.closest("[data-hs]") || !id || userOf(id)) continue
                if (!busy.has(id) && !todo.includes(id)) todo.push(id)
            }
            pump()
        },
        { rootMargin: "800px" },
    )

    /** Queue every new card, then hide the known bad ones. */
    function scanCards() {
        if (!on()) return
        for (const card of document.querySelectorAll(CARD)) {
            if (queued.has(card)) continue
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

    // Scan again after the settings change, as content.js shows all hidden items then;
    // watch all cards again, so ones on screen while the rule was off get looked up
    api.storage.onChanged.addListener((changes) => {
        if (!changes.settings) return
        seenSoon.disconnect()
        queued = new WeakSet()
        setTimeout(scanCards, 100)
    })

    api.storage.local.get("pixiv").then((saved) => {
        db = { ...db, .../** @type {Partial<typeof db> | undefined} */ (saved.pixiv) }

        // Drop answers too old to use, so the cache does not grow without end
        const old = Object.keys(db.users).filter((id) => !userOf(id))
        for (const id of old) delete db.users[id]
        if (old.length) save()
        log("loaded", Object.keys(db.users).length, "artists, dropped", old.length)
        scanCards()
    })
})()
