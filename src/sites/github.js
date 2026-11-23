// Hides a GitHub repo, issue, pull request or discussion page whole when its own text is
// Chinese: the repo's description or README, or the issue's title.
;(() => {
    // Page titles: "owner/repo: description" ("GitHub - " first when signed out),
    // "Title · Issue #1 · owner/repo", "Title by user · Pull Request #1 · owner/repo",
    // "Title · owner/repo · Discussion #1"
    const REPO = /^(?:GitHub - )?[^/\s]+\/[^:\s]+(?:: (.+))?$/
    const ISSUE = /^(.+?)(?: by \S+)? · (?:Issue|Pull Request) #\d+ · /
    const DISCUSSION = /^(.+?) · [^/\s]+\/\S+ · Discussion #\d+$/

    // README lines that are prose, not code
    const LINES = "p,li,h1,h2,h3,h4,h5,h6,td"

    // The page part hidden, and the address and title it was hidden for
    /** @type {Element | null} */
    let hidden = null
    let at = ""

    /** @param {string} t */
    const chinese = (t) => isChinese(t) && !(settings.traditional && isTraditional(t))

    /**
     * Whether the README is mostly Chinese, so a line like 简体中文 in an English one does not count.
     *
     * @param {Element} readme
     */
    function chineseReadme(readme) {
        const lines = [...readme.querySelectorAll(LINES)]
            .filter((e) => !e.closest("pre") && !e.querySelector(LINES))
            .map((e) => e.textContent?.trim() ?? "")
            .filter(Boolean)
        return lines.filter(chinese).length * 2 > lines.length
    }

    // The last README judged, with its text length and verdict, so it is judged once
    /** @type {{ readme?: Element; size?: number; bad?: boolean }} */
    let last = {}

    /** Whether this page's own text is Chinese. */
    function badPage() {
        const title = document.title
        const own = ISSUE.exec(title)?.[1] ?? DISCUSSION.exec(title)?.[1]
        if (own) return chinese(own)

        const about = REPO.exec(title)
        if (!about) return false
        if (about[1] && chinese(about[1])) return true
        const readme = document.querySelector("article.markdown-body")
        if (!readme) return false

        const size = readme.textContent?.length
        if (last.readme !== readme || last.size !== size) {
            last = { readme, size, bad: chineseReadme(readme) }
        }
        return Boolean(last.bad)
    }

    // The page as it is now: the title changes a moment after the address on in-page moves
    const page = () => `${location.href}\n${document.title}`

    function refresh() {
        // In-page moves reuse the page, so show it again on a new address or title
        if (hidden && (at !== page() || !hidden.isConnected || !active)) {
            show(hidden)
            hidden = null
        }
        if (!active || !settings.rules.text || hidden) return

        const main = document.querySelector("main")
        if (!main || !badPage()) return
        hide(main)
        hidden = main
        at = page()
    }

    let waiting = false
    new MutationObserver(() => {
        if (waiting) return
        waiting = true
        requestAnimationFrame(() => {
            waiting = false
            refresh()
        })
    }).observe(document.documentElement, { childList: true, subtree: true })

    // content.js shows all hidden items when the settings change
    api.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !changes.settings) return
        hidden = null
        last = {}
        setTimeout(refresh, 100)
    })
})()
