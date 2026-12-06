// What the site scripts share: a cache of answers, a queue of lookups and a watch for cards.

/**
 * Whether our own requests may run for a site lookup on this page. What the page itself gives, and
 * cached answers, are used either way.
 *
 * @param {Lookup} name
 */
const mayLookUp = (name) => active && settings.lookups[name]

// Cached answers stay valid this long (ms).
const KEEP = 30 * 24 * 3600 * 1000

// A lookup that failed this many times is dropped, so it does not hold up the rest
const TRIES = 3

/**
 * A cached answer, if still fresh.
 *
 * @template {{ t: number }} E
 * @param {E | undefined} entry
 */
function fresh(entry) {
    return entry && Date.now() - entry.t < KEEP ? entry : undefined
}

/**
 * Keeps `db`, tables of answers by id, in storage.local under `name`: fills it with the saved
 * answers still fresh, and with what other tabs save later.
 *
 * @param {string} name
 * @param {Record<string, Record<string, { t: number }>>} db
 */
function lookupCache(name, db) {
    let timer = 0

    /** Save the cache now if a change is waiting. */
    function flush() {
        if (!timer) return
        clearTimeout(timer)
        timer = 0
        api.storage.local.set({ [name]: db })
    }

    /** Save the cache, debounced by 1 s, since each save writes all of it. */
    function save() {
        clearTimeout(timer)
        timer = setTimeout(flush, 1000)
    }

    // Leaving the page must not lose the answers still waiting for the debounce
    addEventListener("pagehide", flush)

    /** @param {unknown} saved */
    function merge(saved) {
        const tables = /** @type {Partial<typeof db> | undefined} */ (saved)
        for (const table of Object.keys(db)) Object.assign(db[table], tables?.[table])
    }

    api.storage.onChanged.addListener((changes, area) => {
        if (area === "local") merge(changes[name]?.newValue)
    })

    const loaded = api.storage.local.get(name).then((saved) => {
        merge(saved[name])

        // Drop answers too old to use, so the cache does not grow without end
        for (const table of Object.values(db)) {
            for (const id of Object.keys(table)) {
                if (fresh(table[id])) continue
                delete table[id]
                save()
            }
        }
    })

    return { save, loaded }
}

/**
 * Runs lookups a few at a time while `on`. A failed one goes back to the front, and all wait
 * `pause` ms before the next try; one that failed `TRIES` times is dropped.
 *
 * @template T
 * @param {{
 *     run: (item: T) => Promise<void>
 *     on: () => boolean
 *     parallel: number
 *     pause: number
 *     gap?: number
 *     log: (...args: unknown[]) => void
 * }} o
 *   `gap` is the time (ms) between two starts, plus up to as much again at random.
 */
function lookupQueue({ run, on, parallel, pause, gap = 0, log }) {
    /** @type {T[]} */
    const todo = []
    /** @type {Set<T>} */
    const busy = new Set()
    /** @type {Map<T, number>} */
    const fails = new Map()
    let pausedUntil = 0
    let nextAt = 0
    let timer = 0

    /** Start queued items while there is room, spaced and not during a pause. */
    function pump() {
        clearTimeout(timer)
        while (on() && busy.size < parallel && todo.length) {
            const wait = Math.max(pausedUntil, nextAt) - Date.now()
            if (wait > 0) {
                timer = setTimeout(pump, wait)
                return
            }
            nextAt = Date.now() + gap + Math.random() * gap

            const item = /** @type {T} */ (todo.shift())
            busy.add(item)
            run(item)
                .then(
                    () => fails.delete(item),
                    (e) => {
                        log("failed", e)
                        const n = (fails.get(item) ?? 0) + 1
                        if (n < TRIES) {
                            fails.set(item, n)
                            todo.unshift(item)
                        } else fails.delete(item)
                        pausedUntil = Math.max(pausedUntil, Date.now() + pause)
                    },
                )
                .finally(() => {
                    busy.delete(item)
                    pump()
                })
        }
    }

    return {
        /**
         * Queue an item, unless it waits or runs already.
         *
         * @param {T} item
         */
        add(item) {
            if (!busy.has(item) && !todo.includes(item)) todo.push(item)
            pump()
        },

        /**
         * Start nothing until a time (ms).
         *
         * @param {number} until
         */
        hold(until) {
            pausedUntil = Math.max(pausedUntil, until)
        },
    }
}

/**
 * A lookup by id that cards asking together share, so one request serves them all.
 *
 * @template T
 * @param {(id: string) => Promise<T>} read
 */
function sharedLookup(read) {
    /** @type {Map<string, Promise<T>>} */
    const busy = new Map()
    return (/** @type {string} */ id) => {
        let lookup = busy.get(id)
        if (!lookup) {
            lookup = read(id).finally(() => busy.delete(id))
            busy.set(id, lookup)
        }
        return lookup
    }
}

/**
 * Watches the page for cards while hiding is on: hands each one to `near` when it is about to be
 * seen, and calls `refresh` after every look. Starts after `start` and the settings, and looks at
 * all cards again when the settings change, as content.js may show all hidden items then.
 *
 * @param {{
 *     cards: string
 *     ready?: (card: HTMLElement) => boolean
 *     near: (card: HTMLElement) => void
 *     refresh: () => void
 *     start: Promise<unknown>
 * }} o
 *   A card that is not `ready` is asked again on the next change.
 */
function watchCards({ cards, ready, near, refresh, start }) {
    // Cards already handed to the observer
    let known = new WeakSet()

    // A lookup waits until its card is about to be seen, since lists load more on scroll
    const seenSoon = new IntersectionObserver(
        (entries) => {
            if (!active) return
            for (const e of entries) {
                if (!e.isIntersecting) continue
                seenSoon.unobserve(e.target)
                near(/** @type {HTMLElement} */ (e.target))
            }
        },
        { rootMargin: "800px" },
    )

    function look() {
        if (!active) return
        for (const card of document.querySelectorAll(cards)) {
            if (known.has(card) || !(card instanceof HTMLElement)) continue
            if (ready && !ready(card)) continue
            known.add(card)
            seenSoon.observe(card)
        }
        refresh()
    }

    // Look for new cards once per frame, since the page changes often
    onPageChange(look)

    afterSettings.push(() =>
        start.then(() => {
            seenSoon.disconnect()
            known = new WeakSet()
            look()
        }),
    )
}

// A place, or the country of an app store like "China App Store" or "China Android App"
const X_CHINA = /^China( App Store| Android App)?$/i

/**
 * Why X's answer about an account puts it in China, by its place or the app store it connects
 * through, with X's own label for each; `x` tells an account linked from another site.
 *
 * @param {{ place: string; source?: string } | undefined} user
 * @param {string} handle
 * @param {boolean} [x]
 * @returns {Why | null}
 */
function xWhy(user, handle, x = false) {
    const [field, key] = !user
        ? []
        : X_CHINA.test(user.place)
          ? [user.place, x ? "why_xPlace" : "why_place"]
          : X_CHINA.test(user.source ?? "")
            ? [user.source, x ? "why_xSource" : "why_source"]
            : []
    if (!field || !key) return null
    const value = api.i18n.getMessage("whyWith", [field, `@${handle}`])
    return because(key, value, { link: `https://x.com/${handle}/about` })
}
