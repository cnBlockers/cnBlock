const HAN = /\p{Unified_Ideograph}/u

/**
 * Numbers from a to b, both included.
 *
 * @param {number} a
 * @param {number} b
 */
function range(a, b) {
    return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}

/**
 * Han chars a legacy encoding decodes from the byte ranges. Each pair is followed by a newline so a
 * bad pair does not shift the rest.
 *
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
 *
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
 *
 * @param {string} t
 */
function hasManyRare(t) {
    const han = [...new Set(t)].filter((c) => HAN.test(c))
    return han.length >= 10 && han.filter((c) => !commonHan().has(c)).length >= 2
}

// Chars and words that lean Chinese, as Japanese hardly uses them
const ZH_WORDS =
    /[哦呀很麼們耶欸嘛嘅]|謝謝|這個|什麼|怎麼|沒有|因為|如果|喜歡|真的|頻道|資訊|電視|隨選|寰宇|吐槽|全網|網友|訂閱|關注|台灣|臺灣|繁體|簡體|正體|毛澤東|江澤民|中共|共產黨|央視|川普|有限公司|有限責任公司|股份/

// Taiwan pages are let through
const TAIWAN = /^zh[-_](hant[-_])?tw$/i

const KANA = /[\u3040-\u30ff\uff65-\uff9f]/

/**
 * True if the text without kana has a Chinese-only char, a Chinese-leaning word, a full-width comma
 * or many rare kanji; or text with kana has a kana-free run with two Chinese-only chars; or a zh
 * lang.
 *
 * @param {string} t
 * @param {string} [lang]
 */
function isChinese(t, lang = "") {
    if (TAIWAN.test(lang)) return false
    if (!HAN.test(t)) return false
    if (/^zh/i.test(lang)) return true
    if (KANA.test(t)) return t.split(KANA).some((run) => hasChineseOnly(run, 2))
    // Japanese writes 、 where Chinese writes ，
    return hasChineseOnly(t) || ZH_WORDS.test(t) || t.includes("，") || hasManyRare(t)
}

// Big5 trail bytes
const BIG5_TRAIL = [...range(0x40, 0x7e), ...range(0xa1, 0xfe)]

/** @type {{ simplified: Set<string>; traditional: Set<string> } | undefined} */
let __scriptCache

/**
 * Han chars only one script uses: Simplified ones are in GB2312 but not in Big5 or Japanese,
 * Traditional ones are in common Big5 but not in GB2312.
 */
function scriptHan() {
    if (__scriptCache) return __scriptCache
    const gb = new Set(hanOf("gbk", range(0xb0, 0xf7), range(0xa1, 0xfe)))
    const big5 = new Set(hanOf("big5", range(0xa4, 0xf9), BIG5_TRAIL))
    const common = hanOf("big5", range(0xa4, 0xc6), BIG5_TRAIL)
    return (__scriptCache = {
        simplified: new Set([...gb].filter((c) => !big5.has(c) && !japaneseHan().has(c))),
        traditional: new Set(common.filter((c) => !gb.has(c))),
    })
}

const HANT = /^zh[-_](hant|tw|hk|mo)\b/i
const HANS = /^zh[-_](hans|cn|sg)\b/i

// Bopomofo and Cantonese chars, written in Taiwan and Hong Kong only
const TW_HK = /[ㄅ-ㄯㆠ-ㆿ嘅咗喺啲]/

// Mainland words Taiwan writes otherwise (網路, 資訊, 影片, 軟體, 品質)
const MAINLAND = /網絡|信息|視頻|軟件|質量/

/**
 * True if Chinese text is Traditional: a Traditional lang, a Taiwan or Hong Kong sign, or a
 * Traditional-only char and no Simplified-only one or mainland word. Text with none counts as
 * Simplified.
 *
 * @param {string} t
 * @param {string} [lang]
 */
function isTraditional(t, lang = "") {
    if (HANT.test(lang)) return true
    if (HANS.test(lang)) return false
    if (TW_HK.test(t)) return true
    if (MAINLAND.test(t)) return false

    const { simplified, traditional } = scriptHan()
    const chars = [...new Set(t)]
    return chars.some((c) => traditional.has(c)) && !chars.some((c) => simplified.has(c))
}

// Pinyin finals; ü is written u when marks are dropped, or v as in "lv"
const FINALS =
    "iang|iong|uang|ang|eng|ing|ong|iao|ian|uai|uan|ai|ao|an|ei|en|ia|ie|in|iu|ou|ua|ue|ui|un|uo|ve|a|e|i|o|u|v"

// A word of pinyin syllables; one without an initial comes only first, like "ou" in "ouyang"
const PINYIN_WORD = new RegExp(
    `^(?:ang|eng|ai|ao|an|ei|en|er|ou|a|e|o)?(?:(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])(?:${FINALS}))*$`,
)

// A word of Hepburn romaji syllables, like "shingo" or "matsuyama"
const ROMAJI_WORD =
    /^(?:[kgnhbpmr]?[aieo]|[kgnbpmr]?u|[kgnhbpmr]y[auo]|[sz][aueo]|[td][aeo]|(?:sh|ch|j)[aiuo]|tsu|fu|y[auo]|w[ao]|n|m(?=[bpm])|([kstp])(?=\1)|t(?=ch))+$/

/**
 * True if a Latin-letter person name reads as Chinese pinyin, like "YUNJING LING", and not as
 * Japanese romaji.
 *
 * @param {string} name
 */
function isPinyinName(name) {
    // Full-width letters and tone marks become plain letters
    const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim()
    if (!/^[a-z][a-z\s.,'’-]*$/.test(plain)) return false

    const words = plain.split(/[^a-z]+/).filter(Boolean)
    return (
        words.length >= 2 &&
        words.every((w) => PINYIN_WORD.test(w)) &&
        !words.every((w) => ROMAJI_WORD.test(w))
    )
}
