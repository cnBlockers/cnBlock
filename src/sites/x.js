// Hides X posts by accounts X shows as based in China, Hong Kong or Macau, or connected
// through an app store there. It only adds to what content.js hides, and looks up only
// authors of posts the text rule may have missed.
// Each author's "About this account" comes from X's About query, once, and is cached.
;(() => {
    const POST = 'article[data-testid="tweet"]'

    // A place, or the country of an app store like "China App Store" or "China Android App"
    const CHINA = /^(China|Hong Kong|Macao|Macau)( App Store| Android App)?$|Administrative Region/i

    // Cached answers stay valid this long (ms).
    const KEEP = 30 * 24 * 3600 * 1000

    // Wait this long (ms) after an error without a rate limit reset time.
    const PAUSE = 5 * 60 * 1000

    // X allows 50 lookups per 15 minutes; stop at this many left for X's own About pages.
    const RESERVE = 5

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cBlock x]", ...args)

    /** @typedef {{ place: string, source?: string, t: number }} User */

    /** @type {{ users: Record<string, User> }} */
    let db = { users: {} }

    /** @type {Promise<{ bearer: string, id: string }> | undefined} */
    let keys

    // Keys read from the page failed, so read them from a fresh page next time.
    let stale = false

    // Fresh keys failed too, so stop lookups on this page.
    let stopped = false

    // Posts already handed to the queue.
    let queued = new WeakSet()

    /** @type {string[]} */
    const todo = []
    let running = false
    let pausedUntil = 0
    let saveTimer = 0
    let wakeTimer = 0

    /** Save the cache shortly after the last change. */
    function save() {
        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => api.storage.local.set({ x: db }), 1000)
    }

    /** Whether lookups and their hiding are on. */
    const on = () => active && settings.rules.accounts && !stopped

    /**
     * The author's handle of a post, lowercase, from the first link in its name line.
     * @param {Element} post
     */
    function authorOf(post) {
        const href = post.querySelector('[data-testid="User-Name"] a')?.getAttribute("href")
        return /^\/(\w{1,15})$/.exec(href ?? "")?.[1].toLowerCase() ?? ""
    }

    /**
     * The cached answer for a handle, if still fresh.
     * @param {string} handle
     */
    function userOf(handle) {
        const hit = db.users[handle]
        return hit && Date.now() - hit.t < KEEP ? hit : undefined
    }

    /** @param {string} url */
    const textOfUrl = async (url) => (await fetch(url)).text()

    /**
     * X's public web app token and the About query ID, read from the bundles a page loads:
     * the token from main.js, the ID from the About chunk, whose file name comes from the
     * chunk maps inlined in the page. Reads this page, or a fresh one if `fresh`.
     * @param {boolean} fresh
     */
    async function readKeys(fresh) {
        const html = fresh
            ? await textOfUrl("/home")
            : [...document.scripts].map((s) => s.outerHTML).join("\n")
        const base = /\w\.p="(https:[^"]+)"/.exec(html)?.[1]
        const [, chunk, name] = /(\d+):"([^"]*loader\.AboutAccount[^"]*)"/.exec(html) ?? []
        const hash = new RegExp(`\\b${chunk}:"([0-9a-f]+)"`).exec(html)?.[1]
        const main = /src="([^"]+\/main\.\w+\.js)"/.exec(html)?.[1]
        log("bundles", { fresh, base, chunk, name, hash, main })
        if (!base || !hash || !main) throw new Error("no X bundles found")

        const [about, app] = await Promise.all([
            textOfUrl(`${base}${name}.${hash}a.js`),
            textOfUrl(main),
        ])
        const id = /id:"([\w-]+)",metadata:\{[^}]*\},name:"AboutAccountQuery"/.exec(about)?.[1]
        const bearer = /"(AAAAAAAAAAAAAAAAAAAAA[\w%]+)"/.exec(app)?.[1]
        log("keys", { id, bearer: Boolean(bearer) })
        if (!id || !bearer) throw new Error("no token or query ID in X bundles")
        return { bearer, id }
    }

    /**
     * Ask X where an account is based and which app store it connects through.
     * @param {string} handle
     */
    async function readUser(handle) {
        const csrf = /(?:^|;\s*)ct0=([^;]+)/.exec(document.cookie)?.[1]
        if (!csrf) throw new Error("not signed in")

        // Read once per page; on failure read again at the next try
        keys ??= readKeys(stale).catch((e) => {
            keys = undefined
            stopped = stale
            throw e
        })
        const { bearer, id } = await keys

        const vars = encodeURIComponent(JSON.stringify({ screenName: handle }))
        const res = await fetch(`/i/api/graphql/${id}/AboutAccountQuery?variables=${vars}`, {
            credentials: "include",
            headers: {
                authorization: `Bearer ${bearer}`,
                "x-csrf-token": csrf,
                "x-twitter-auth-type": "OAuth2Session",
                "x-twitter-active-user": "yes",
            },
        })

        // Pause until the window resets when it runs low, so lookups never use it all up
        const left = Number(res.headers.get("x-rate-limit-remaining") ?? RESERVE + 1)
        const reset = 1000 * Number(res.headers.get("x-rate-limit-reset"))
        log("query", id, handle, res.status, { left, reset: new Date(reset) })
        if (res.status === 429 || left <= RESERVE) pausedUntil = reset || Date.now() + PAUSE

        // A rotated query ID answers 400 or 404: read fresh keys once, then give up
        if (res.status === 400 || res.status === 404) {
            stopped = stale
            stale = true
            keys = undefined
        }
        if (!res.ok) throw new Error(`status ${res.status} for ${handle}`)

        const body = await res.json()
        const about = body?.data?.user_result_by_screen_name?.result?.about_profile
        return { place: String(about?.account_based_in ?? ""), source: String(about?.source ?? "") }
    }

    /** @param {string} handle */
    async function judge(handle) {
        if (userOf(handle)) return
        const user = await readUser(handle)
        log("user", handle, user)
        db.users[handle] = { ...user, t: Date.now() }
        save()
        refresh()
    }

    /** Start the next queued handle, or try again when the pause ends. */
    function pump() {
        if (!on() || running || !todo.length) return
        const wait = pausedUntil - Date.now()
        if (wait > 0) {
            clearTimeout(wakeTimer)
            wakeTimer = setTimeout(pump, wait)
            return
        }

        const handle = /** @type {string} */ (todo.shift())
        running = true
        judge(handle)
            .catch((e) => {
                log("failed", e)
                todo.unshift(handle)
                pausedUntil = Math.max(pausedUntil, Date.now() + PAUSE)
            })
            .finally(() => {
                running = false
                pump()
            })
    }

    /**
     * Whether the text rule may have missed a Chinese post, so its author is worth a lookup:
     * tagged Chinese (shown as Traditional), or Han text with no kana.
     * @param {Element} post
     */
    function unsure(post) {
        const body = post.querySelector('[data-testid="tweetText"]')
        const text = body?.textContent ?? ""
        return /^zh/i.test(body?.getAttribute("lang") ?? "") || (HAN.test(text) && !KANA.test(text))
    }

    /**
     * Whether a post's author is known to be based in, or connected from, China.
     * @param {Element} post
     */
    function bad(post) {
        const user = userOf(authorOf(post))
        return Boolean(user && (CHINA.test(user.place) || CHINA.test(user.source ?? "")))
    }

    /** Hide the posts whose author is known to be bad. */
    function refresh() {
        if (!on()) return
        for (const post of document.querySelectorAll(POST)) {
            if (!post.hasAttribute("data-hs") && bad(post)) hide(post)
        }
    }

    // Look up an author only when the post is about to be seen, since feeds load on scroll.
    const seenSoon = new IntersectionObserver(
        (entries) => {
            if (!on()) return
            for (const e of entries) {
                if (!e.isIntersecting) continue
                seenSoon.unobserve(e.target)

                // Only posts content.js let through but may be Chinese need a lookup
                if (e.target.closest("[data-hs]") || !unsure(e.target)) continue
                const handle = authorOf(e.target)
                if (handle && !userOf(handle) && !todo.includes(handle)) todo.push(handle)
            }
            pump()
        },
        { rootMargin: "800px" },
    )

    /** Queue every new post, then hide the known bad ones. */
    function scanPosts() {
        if (!on()) return
        for (const post of document.querySelectorAll(POST)) {
            if (queued.has(post)) continue
            queued.add(post)
            seenSoon.observe(post)
        }
        refresh()
    }

    let waiting = false

    // Look for new posts once per frame, since the page changes often.
    new MutationObserver(() => {
        if (waiting) return
        waiting = true
        requestAnimationFrame(() => {
            waiting = false
            scanPosts()
        })
    }).observe(document.documentElement, { childList: true, subtree: true })

    // Scan again after the settings change, as content.js shows all hidden items then;
    // watch all posts again, so ones on screen while the rule was off get looked up
    api.storage.onChanged.addListener((changes) => {
        if (!changes.settings) return
        seenSoon.disconnect()
        queued = new WeakSet()
        setTimeout(scanPosts, 100)
    })

    api.storage.local.get("x").then((saved) => {
        db = { ...db, .../** @type {Partial<typeof db> | undefined} */ (saved.x) }

        // Drop answers too old to use, so the cache does not grow without end
        const old = Object.keys(db.users).filter((h) => !userOf(h))
        for (const h of old) delete db.users[h]
        if (old.length) save()
        log("loaded", Object.keys(db.users).length, "users, dropped", old.length)
        scanPosts()
    })
})()
