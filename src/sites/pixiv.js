// Hides Pixiv works with Chinese tags, and works, users and comments by artists in China.
// Tags come from Pixiv's own answers (pixiv-page.js); a card shows no region, so each
// artist's profile is fetched once and cached.
;(() => {
    // A unit: a list item (work, novel, user or comment) with no list inside, a search or
    // home card, a suggested user, or a box this script marked around a work no other holds
    const CARD = [
        'li:has(a[href^="/users/"], a[href*="/artworks/"], a[href*="/novel/show.php"]):not(:has(li))',
        '[data-ga4-label="thumbnail"]',
        '[data-ga4-label="work_content"]',
        'div[data-ga4-entity-id^="user/"]:has(a[href^="/users/"])',
        // A creator's cell on the requests page: name, button and three works
        'ul > div:has(a[href^="/users/"])',
        "[data-cb-unit]",
    ].join(",")

    // Links to works
    const WORK_LINK = 'a[href*="/artworks/"], a[href*="/novel/show.php?id="]'

    // The content column of a page, which a work or profile page hides whole
    const PAGE = ".__top_side_menu_body"

    // Region code to hide
    const CHINA = "CN"

    // Regions not targeted, whose artists a Chinese profile text does not hide
    const SPARED = new Set(["HK", "MO", "TW"])

    // Kana letters, without the half-width dots that emoticons use
    const KANA = /[ぁ-ゖァ-ヺ]/

    // Tags that name Chinese as a work's language; a tag may join several with "/"
    const LANG_TAGS = new Set(
        "中国語 中国语 中國語 中文 简中 簡中 简体中文 簡体中文 簡體中文 繁中 繁体中文 繁體中文 chinese".split(
            " ",
        ),
    )

    // Blocked sites used worldwide, so a link to one says nothing about where an artist lives
    const WORLDWIDE = new Set(["tiktok.com"])

    // Sites and mail hosts in a profile text, as links or after an "@"
    const TEXT_HOST = /(?:https?:\/\/|@)([a-z\d-]+(?:\.[a-z\d-]+)+)/gi

    // An X account link, with the handle
    const X_LINK = /^https?:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/(\w{1,15})\b/i

    // Cached profiles judged by an older version of the checks are looked up again
    const VERSION = 3

    // Wait this long (ms) after an error.
    const PAUSE = 5 * 60 * 1000

    // Requests in flight at once.
    const PARALLEL = 4

    // A request starts this long (ms) after the last one, plus up to as much again at random.
    const GAP = 100

    // Set to true to log every lookup and verdict to the page console.
    const DEBUG = false

    /** @param {unknown[]} args */
    const log = (...args) => DEBUG && console.debug("[cnBlock pixiv]", ...args)

    /**
     * `zh` and `hant` tell whether the profile text is mostly Chinese and Traditional; `link` the
     * site in China the profile links to, or empty; `x` the artist's X handle, in lower case; `v`
     * the version of the checks.
     *
     * @typedef {{
     *     region: string
     *     zh: boolean
     *     hant: boolean
     *     link: string
     *     x?: string
     *     v: number
     *     t: number
     * }} User
     */

    /** @type {{ users: Record<string, User> }} */
    const db = { users: {} }
    const cache = lookupCache("pixiv", db)

    // X's answers about accounts, which x.js keeps, read for artists who link their X account
    /** @type {Record<string, { place: string; source?: string; t: number }>} */
    let xUsers = {}
    const usersIn = (/** @type {any} */ saved) => saved?.users ?? {}
    api.storage.local.get("x").then((saved) => {
        xUsers = usersIn(saved.x)
        refresh()
    })
    api.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !changes.x) return
        xUsers = usersIn(changes.x.newValue)
        refresh()
    })

    // Works by id: whether they read as Chinese and Traditional, and their artist
    /** @type {Map<string, { zh: boolean; hant: boolean; user: string }>} */
    const works = new Map()

    // Work ids by artist id, so an artist can be judged by their works seen
    /** @type {Map<string, Set<string>>} */
    const worksBy = new Map()

    // An artist counts as in China when at least this many of their works were seen and
    // more than half of them read as Chinese
    const MIN_WORKS = 2

    // Units this script hid, shown again when they no longer hold a bad artist or work
    const mine = new WeakSet()

    // The page's artist last queued, and how long (ms) a profile page's own answer may take
    let pageLookup = ""
    const OWN_ANSWER = 3000

    const lookupOn = () => mayLookUp("pixiv")

    /**
     * A cached profile, if fresh and judged by the current checks.
     *
     * @param {string} id
     */
    const known = (id) => {
        const user = fresh(db.users[id])
        return user?.v === VERSION ? user : undefined
    }

    /** The path without a language prefix like `/en`. */
    const path = () => location.pathname.replace(/^\/[a-z]{2}\//, "/")

    /**
     * The id in the first artist link of an element, else in a thumbnail's `data-gtm-user-id`.
     *
     * @param {Element | null} el
     */
    const linkedUser = (el) =>
        /^\/users\/(\d+)/.exec(
            el?.querySelector('a[href^="/users/"]')?.getAttribute("href") ?? "",
        )?.[1] ??
        el?.querySelector("[data-gtm-user-id]")?.getAttribute("data-gtm-user-id") ??
        ""

    /**
     * The artist of the page: the owner of a profile page, or the author of a work page, whose
     * first artist link is in the block holding the work. Empty on other pages.
     */
    function pageAuthor() {
        const owner = /^\/users\/(\d+)/.exec(path())?.[1]
        if (owner) return owner

        const work = /^\/(artworks\/|novel\/show\.php)/.test(path())
        return work ? linkedUser(document.querySelector('[data-ga4-label="page_root"]')) : ""
    }

    /** @param {Element} el */
    const authorOf = (el) => (el.matches(PAGE) ? pageAuthor() : linkedUser(el))

    /**
     * The work id in a link, a path or a card's `data-ga4-entity-id`. Illust and novel ids are kept
     * in one table, as the two rarely meet on a page.
     *
     * @param {string | null | undefined} s
     */
    const workIn = (s) =>
        /\/artworks\/(\d+)|\/novel\/show\.php\?id=(\d+)|^(?:illust|manga|novel)\/(\d+)$/
            .exec(s ?? "")
            ?.slice(1)
            .find(Boolean) ?? ""

    /**
     * The work of a unit: the page's own work for the page column, else the card's.
     *
     * @param {Element} el
     */
    const workOf = (el) =>
        el.matches(PAGE)
            ? workIn(path() + location.search)
            : workIn(el.getAttribute("data-ga4-entity-id")) ||
              workIn(el.querySelector(WORK_LINK)?.getAttribute("href"))

    // Work links already given a unit, with the link they had then, as pages reuse links
    /** @type {WeakMap<Element, string | null>} */
    const placed = new WeakMap()

    /**
     * Whether an element holds links to no work other than `id`.
     *
     * @param {Element} el
     * @param {string} id
     */
    const onlyWork = (el, id) =>
        [...el.querySelectorAll(WORK_LINK)].every((a) => workIn(a.getAttribute("href")) === id)

    /**
     * Mark a unit around each work link that no unit holds (manga top, requests, a work page's
     * strip of the artist's works): the largest box holding only that work. Class names change, so
     * this keeps working where the selectors above stop matching.
     */
    function markLoneWorks() {
        // A box marked while its list was still loading may hold more works now
        for (const box of document.querySelectorAll("[data-cb-unit]")) {
            const id = workIn(box.querySelector(WORK_LINK)?.getAttribute("href"))
            if (id && onlyWork(box, id)) continue

            box.removeAttribute("data-cb-unit")
            if (mine.delete(box)) show(box)
            for (const a of box.querySelectorAll(WORK_LINK)) placed.delete(a)
        }

        const links = [...document.querySelectorAll(WORK_LINK)].filter(
            (a) => placed.get(a) !== a.getAttribute("href"),
        )
        if (!links.length) return

        const units = new Set(document.querySelectorAll(CARD))
        const column = document.querySelector(PAGE)
        for (const a of links) {
            placed.set(a, a.getAttribute("href"))
            const id = workIn(a.getAttribute("href"))
            if (!id || workIn(path() + location.search) === id) continue

            let box = a
            for (
                let e = a.parentElement;
                e && e !== column && e !== document.body;
                e = e.parentElement
            ) {
                // A unit of this work alone holds it already; one with more works (a
                // creator's cell) still needs a box per work
                const only = onlyWork(e, id)
                if (units.has(e) && only) break
                if (only) box = e
                else {
                    if (box !== a) box.setAttribute("data-cb-unit", "")
                    break
                }
            }
        }
    }

    /**
     * Whether lines of text are mostly Chinese: more read as Chinese than hold kana, so a Japanese
     * profile with a Chinese line (禁止转载), or a work with one Chinese tag, stays.
     *
     * @param {string[]} lines
     */
    function mostlyChinese(lines) {
        const zh = lines.filter((l) => isChinese(l)).length
        return zh > 0 && zh > lines.filter((l) => KANA.test(l)).length
    }

    /**
     * Whether lines of text are mostly Japanese: some hold kana, and at least as many as read as
     * Chinese.
     *
     * @param {string[]} lines
     */
    function mostlyJapanese(lines) {
        const kana = lines.filter((l) => KANA.test(l)).length
        return kana > 0 && kana >= lines.filter((l) => isChinese(l)).length
    }

    /** @param {string} tag */
    const isLangTag = (tag) => tag.split("/").some((t) => LANG_TAGS.has(t.trim().toLowerCase()))

    /**
     * Note the works with tags anywhere in an answer. Lists hold tag names, a work's own answer `{
     * tags: [{ tag }] }`, the home feed `[{ name }]`, the novel ranking `tag_a`; the illust ranking
     * names its ids `illust_id`. Novels carry their `language`, like `zh-cn`.
     *
     * @param {any} v
     */
    function readWorks(v) {
        if (!v || typeof v !== "object") return
        const tags = [v.tags, v.tag_a, v.tags?.tags].find(Array.isArray)
        const id = v.id ?? v.illust_id
        if (id && tags) {
            const names = tags.map((t) => String(typeof t === "string" ? t : (t?.tag ?? t?.name)))
            const lang = String(v.language ?? "")
            const title = String(v.title ?? v.illustTitle ?? "")

            // The language a work states wins; then its title, which is the artist's own,
            // as others add tags; tags decide only for a title with neither Chinese nor kana
            const stated = (/^zh/i.test(lang) && !TAIWAN.test(lang)) || names.some(isLangTag)
            const titled = isChinese(title) || (KANA.test(title) ? false : undefined)
            const user = String(v.userId ?? v.user_id ?? "")
            works.set(String(id), {
                zh: stated || (titled ?? mostlyChinese(names)),
                hant: !HANS.test(lang) && isTraditional(title + names.join("")),
                user,
            })
            if (user) worksBy.set(user, (worksBy.get(user) ?? new Set()).add(String(id)))
        }
        for (const c of Object.values(v)) readWorks(c)
    }

    /**
     * The signs in a profile answer's body; empty for a deleted artist.
     *
     * @param {any} body
     * @returns {User}
     */
    function profileOf(body) {
        // The region is empty when the artist has not set one
        const comment = String(body?.comment ?? "")
        const lines = comment.split("\n")
        const links = [body?.webpage, ...Object.values(body?.social ?? {}).map((s) => s?.url)]
        const hosts = [
            ...links.filter((u) => URL.canParse(u)).map((u) => new URL(u).hostname),
            ...[...comment.matchAll(TEXT_HOST)].map((m) => m[1].toLowerCase()),
        ]

        // Japanese artists link Weibo or bilibili too, to reach fans in China, so a link
        // counts only beside a profile text that is not mostly Japanese
        const china = (/** @type {string} */ h) =>
            isBlockedHost(h) && !withParents(h).some((p) => WORLDWIDE.has(p))
        return {
            region: String(body?.region?.region ?? ""),
            zh: mostlyChinese(lines),
            hant: isTraditional(comment),
            link: mostlyJapanese(lines) ? "" : (hosts.find(china) ?? ""),
            x: X_LINK.exec(String(body?.social?.twitter?.url ?? ""))?.[1].toLowerCase(),
            v: VERSION,
            t: Date.now(),
        }
    }

    /**
     * @param {string} id
     * @param {User} user
     */
    function remember(id, user) {
        log("user", id, user)
        db.users[id] = user
        cache.save()
    }

    /** @param {string} id */
    async function judge(id) {
        const res = await fetch(`/ajax/user/${id}?full=1`, { credentials: "same-origin" })

        // A deleted artist answers 404 for good, so cache it as no signs
        if (!res.ok && res.status !== 404) throw new Error(`status ${res.status} for ${id}`)
        remember(id, profileOf(res.ok ? (await res.json()).body : undefined))
        refresh()
    }

    const queue = lookupQueue({
        run: judge,
        on: lookupOn,
        parallel: PARALLEL,
        pause: PAUSE,
        gap: GAP,
        log,
    })

    // Pixiv's own answers: works' tags, and profiles the page fetched, which save a lookup
    document.addEventListener("cnblock-pixiv", (e) => {
        if (!active) return
        const detail = String(/** @type {CustomEvent} */ (e).detail)
        const cut = detail.indexOf("\n")
        const url = detail.slice(0, cut)

        let data
        try {
            data = JSON.parse(detail.slice(cut + 1))
        } catch {
            return
        }
        readWorks(data)

        const user = /\/ajax\/user\/(\d+)\?(?:.*&)?full=1\b/.exec(url)?.[1]
        if (user && data?.body && !known(user)) remember(user, profileOf(data.body))
        refresh()
    })

    /**
     * Whether a work reads as Chinese (Simplified only with the Traditional switch on).
     *
     * @param {{ zh: boolean; hant: boolean } | undefined} work
     */
    const chinese = (work) => Boolean(work?.zh && !(settings.traditional && work.hant))

    /**
     * Why most of an artist's works seen on this page read as Chinese, from at least `MIN_WORKS` of
     * them, or null.
     *
     * @param {string} id
     */
    function chineseWorks(id) {
        const seen = [...(worksBy.get(id) ?? [])]
        const zh = seen.filter((w) => chinese(works.get(w))).length
        if (seen.length < MIN_WORKS || zh * 2 <= seen.length) return null
        const value = api.i18n.getMessage("whyWorksCount", [String(zh), String(seen.length)])
        return because("why_works", value, { link: userPage(id) })
    }

    /** @param {string} id */
    const userPage = (id) => `https://www.pixiv.net/users/${id}`

    /**
     * Why a unit's artist is known to be based in China, or null: most of their works seen read as
     * Chinese, or the region says so, or the profile links to a site in China, or X put the linked
     * X account in China (from x.js's cache), or its text is Chinese (Simplified only with the
     * Traditional switch on) and the region is not one left alone.
     *
     * @param {Element} el
     * @returns {Why | null}
     */
    function badArtist(el) {
        const id = authorOf(el)
        const most = chineseWorks(id)
        if (most) return most

        const user = known(id)
        if (!user) return null
        const link = userPage(id)
        if (user.region === CHINA) return because("why_region", countryName(CHINA), { link })
        if (user.link) return because("why_profileLink", user.link, { link })
        const x = user.x ? xWhy(fresh(xUsers[user.x]), user.x, true) : null
        if (x) return x
        const zh = user.zh && !SPARED.has(user.region) && !(settings.traditional && user.hant)
        return zh ? because("why_profile", undefined, { link }) : null
    }

    /**
     * Whether a unit holding one work holds a Chinese one; a unit with several (a creator's cell)
     * is judged by its artist.
     *
     * @param {Element} el
     */
    function badWork(el) {
        const id = workOf(el)
        return chinese(works.get(id)) && (el.matches(PAGE) || onlyWork(el, id))
    }

    /** Hide the units with a bad artist or work, and show ours that are no more. */
    function refresh() {
        if (!active) return

        // The page column stays across in-page moves, so its artist is checked on every look;
        // a profile page fetches its owner's profile itself, so that answer gets a head start
        const id = pageAuthor()
        if (id && id !== pageLookup && lookupOn() && !known(id)) {
            pageLookup = id
            const wait = path().startsWith("/users/") ? OWN_ANSWER : 0
            setTimeout(() => known(id) || queue.add(id), wait)
        }

        markLoneWorks()
        for (const el of document.querySelectorAll(`${CARD},${PAGE}`)) {
            /** @type {Why | null} */
            const hit = badWork(el) ? because("why_work") : badArtist(el)
            if (hit && !el.hasAttribute("data-hs")) {
                hide(el, hit)
                mine.add(el)
            } else if (!hit && mine.has(el)) {
                show(el)
                mine.delete(el)
            }
        }
    }

    // Look up an artist when a unit is about to be seen; units on screen while the rule
    // was off get looked up once it is on, as all units are watched again then
    watchCards({
        cards: CARD,
        near(el) {
            // Units content.js already hid need no lookup
            const id = authorOf(el)
            if (id && lookupOn() && !el.closest("[data-hs]") && !known(id)) queue.add(id)
        },
        refresh,
        start: cache.loaded,
    })
})()
