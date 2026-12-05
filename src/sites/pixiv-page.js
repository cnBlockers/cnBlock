// Runs in the page's own world: hands Pixiv's JSON answers to pixiv.js, which reads the
// works' tags and the artists' profiles from them, so it needs no requests of its own.
;(() => {
    /**
     * Send an answer as one string, since Firefox hides page objects from content scripts.
     *
     * @param {string} url
     * @param {string} text
     */
    const send = (url, text) =>
        document.dispatchEvent(new CustomEvent("cnblock-pixiv", { detail: `${url}\n${text}` }))

    const ours = (/** @type {string} */ url) =>
        url.startsWith(`${location.origin}/ajax/`) ||
        url.startsWith(`${location.origin}/_next/data/`)

    const pageFetch = window.fetch
    window.fetch = async (...args) => {
        const res = await pageFetch(...args)
        if (res.ok && ours(res.url))
            res.clone()
                .text()
                .then(
                    (t) => send(res.url, t),
                    () => {},
                )
        return res
    }

    // The first page carries its works inline (the ranking does), not in an answer
    document.addEventListener("DOMContentLoaded", () => {
        const data = document.getElementById("__NEXT_DATA__")?.textContent
        if (data) send(location.href, data)
    })
})()
