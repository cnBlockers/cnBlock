const HAN = /\p{Unified_Ideograph}/u

/**
 * Numbers from a to b, both included.
 * @param {number} a
 * @param {number} b
 */
function range(a, b) {
    return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}

/**
 * Han chars a legacy encoding decodes from the byte ranges. Each pair is followed by a newline
 * so a bad pair does not shift the rest.
 * @param {string} label
 * @param {number[]} leads
 * @param {number[]} trails
 * @param {number[]} [prefix]
 */
function hanOf(label, leads, trails, prefix = []) {
    const bytes = Uint8Array.from(
        leads.flatMap((l) => trails.flatMap((t) => [...prefix, l, t, 0x0a])),
    )
    return [...new TextDecoder(label).decode(bytes)].filter((c) => HAN.test(c))
}

/** @type {Set<string> | undefined} */
let __jisCache

/** Han chars Japanese text uses: JIS X 0208 and 0212 kanji, plus Shift_JIS extras. */
function japaneseHan() {
    return (__jisCache ??= new Set([
        ...hanOf("euc-jp", range(0xb0, 0xf4), range(0xa1, 0xfe)),
        ...hanOf("euc-jp", range(0xa1, 0xfe), range(0xa1, 0xfe), [0x8f]),
        ...hanOf("shift_jis", [...range(0x81, 0x9f), ...range(0xe0, 0xfc)], range(0x40, 0xfc)),
    ]))
}

/**
 * True if the text has at least min different Han chars that Japanese does not use.
 * @param {string} t
 * @param {number} [min]
 */
function hasChineseOnly(t, min = 1) {
    let n = 0
    // Each char counts once, so text repeated in an attribute does not count twice
    for (const c of new Set(t)) {
        if (c >= "\u3400" && HAN.test(c) && !japaneseHan().has(c) && ++n >= min) return true
    }
    return false
}

/** @type {Set<string> | undefined} */
let __commonCache

/** Han chars of JIS X 0208 level 1: the kanji Japanese uses every day. */
function commonHan() {
    return (__commonCache ??= new Set(hanOf("euc-jp", range(0xb0, 0xcf), range(0xa1, 0xfe))))
}

/**
 * True if a text with many different Han chars has several outside the common ones, like 國.
 * @param {string} t
 */
function hasManyRare(t) {
    const han = [...new Set(t)].filter((c) => HAN.test(c))
    return han.length >= 10 && han.filter((c) => !commonHan().has(c)).length >= 2
}

// Chars and words that lean Chinese, as Japanese hardly uses them
const ZH_WORDS =
    /[哦呀很麼們耶欸嘛]|謝謝|這個|什麼|怎麼|沒有|因為|如果|喜歡|真的|頻道|資訊|電視|隨選|寰宇|吐槽|全網|網友|訂閱|關注|台灣|臺灣|繁體|簡體|正體|毛澤東|江澤民|中共|共產黨|央視|川普|有限公司|有限責任公司|股份/

// Taiwan pages are let through
const TAIWAN = /^zh[-_](hant[-_])?tw$/i

const KANA = /[\u3040-\u30ff\uff65-\uff9f]/

/**
 * True if the text without kana has a Chinese-only char, a Chinese-leaning word or many rare
 * kanji; or text with kana has a kana-free run with two Chinese-only chars; or a zh lang.
 * @param {string} t
 * @param {string} [lang]
 */
function isChinese(t, lang = "") {
    if (TAIWAN.test(lang)) return false
    if (!HAN.test(t)) return false
    if (/^zh/i.test(lang)) return true
    if (KANA.test(t)) return t.split(KANA).some((run) => hasChineseOnly(run, 2))
    return hasChineseOnly(t) || ZH_WORDS.test(t) || hasManyRare(t)
}
