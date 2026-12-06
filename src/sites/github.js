// Hides a GitHub repo, issue, pull request or discussion page whole when its own text is
// Chinese: the repo's description or README, or the issue's title.
;(() => {
    // Page titles: "owner/repo: description" ("GitHub - " first when signed out),
    // "Title · Issue #1 · owner/repo", "Title by user · Pull Request #1 · owner/repo",
    // "Title · owner/repo · Discussion #1"
    const REPO = /^(?:GitHub - )?[^/\s]+\/[^:\s]+(?:: (.+))?$/
    const ISSUE = /^(.+?)(?: by \S+)? · (Issue|Pull Request) #\d+ · /
    const DISCUSSION = /^(.+?) · [^/\s]+\/\S+ · Discussion #\d+$/

    // README lines that are prose, not code
    const LINES = "p,li,h1,h2,h3,h4,h5,h6,td"

    // The page part hidden, and the address and title it was hidden for
    /** @type {Element | null} */
    let hidden = null
    let at = ""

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
        return lines.filter((l) => hidesChinese(l)).length * 2 > lines.length
    }

    // The last README judged, with its text length and verdict, so it is judged once
    /** @type {{ readme?: Element; size?: number; bad?: boolean }} */
    let last = {}

    /**
     * Why this page's own text is Chinese, or null: its title (an issue, pull request or
     * discussion, or a repository's description) or its README.
     *
     * @returns {Why | null}
     */
    function badPage() {
        const title = document.title
        const issue = ISSUE.exec(title)
        const discussion = DISCUSSION.exec(title)
        const own = issue?.[1] ?? discussion?.[1]
        const kind = issue?.[2] ?? "Discussion"
        if (own) return hidesChinese(own) ? because("why_title", kind) : null

        const about = REPO.exec(title)
        if (!about) return null
        if (about[1] && hidesChinese(about[1])) return because("why_title", "Repository")
        const readme = document.querySelector("article.markdown-body")
        if (!readme) return null

        const size = readme.textContent?.length
        if (last.readme !== readme || last.size !== size) {
            last = { readme, size, bad: chineseReadme(readme) }
        }
        return last.bad ? because("why_readme") : null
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
        const why = main && badPage()
        if (!main || !why) return
        hide(main, why)
        hidden = main
        at = page()
    }

    onPageChange(refresh)

    // content.js may have shown all hidden items after new settings; judge the page again
    afterSettings.push(() => {
        hidden = null
        last = {}
        refresh()
    })
})()
