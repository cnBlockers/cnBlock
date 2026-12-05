// Gives the scripts of src the few extension APIs they use, kept in userscript storage.
// It loads first, so shared.js finds `chrome` where it looks for the browser API.
// Storage uses the `GM.*` calls, which Userscripts (Safari) has too. That manager has its own
// global `browser`, which the manager's own GM calls need, so shared.js picks this one by its id.

const chrome = (() => {
    /** @type {((changes: Record<string, object>, area: string) => void)[]} */
    const listeners = []
    const watched = new Set()

    /** Tells the listeners that a stored value changed. */
    function fire(/** @type {string} */ key, /** @type {unknown} */ oldValue, newValue) {
        for (const fn of listeners) fn({ [key]: { oldValue, newValue } }, "local")
    }

    /** Passes on the changes other tabs make to a key, where the manager can tell. */
    function watch(/** @type {string} */ key) {
        if (watched.has(key) || typeof GM_addValueChangeListener !== "function") return
        watched.add(key)
        GM_addValueChangeListener(key, (_, oldValue, newValue, remote) => {
            if (remote) fire(key, oldValue, newValue)
        })
    }

    const local = {
        async get(/** @type {string} */ key) {
            watch(key)
            const value = await GM.getValue(key)
            return value === undefined ? {} : { [key]: value }
        },
        async set(/** @type {Record<string, unknown>} */ items) {
            for (const [key, value] of Object.entries(items)) {
                watch(key)
                const old = await GM.getValue(key)
                await GM.setValue(key, value)
                fire(key, old, value)
            }
        },
    }

    // Saves run one at a time, so none works from a stale read
    let queue = Promise.resolve()

    return {
        storage: { local, onChanged: { addListener: (fn) => listeners.push(fn) } },
        runtime: {
            id: "userscript",

            // Saves a settings change; the toolbar badge has no place here
            async sendMessage(/** @type {{ save?: Patch }} */ msg) {
                if (!msg.save) return
                const patch = msg.save
                queue = queue.then(async () => {
                    const settings = await loadSettings()
                    applyPatch(settings, patch)
                    await local.set({ settings })
                })
                await queue
            },
        },
    }
})()
