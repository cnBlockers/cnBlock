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
 * The different Han chars in the text that Japanese does not use.
 *
 * @param {string} t
 */
function chineseOnly(t) {
    // Each char counts once, so text repeated in an attribute does not count twice
    return [...new Set(t)].filter((c) => c >= "\u3400" && HAN.test(c) && !japaneseHan().has(c))
}

/** @type {Set<string> | undefined} */
let __commonCache

/** Han chars of JIS X 0208 level 1: the kanji Japanese uses every day. */
function commonHan() {
    return (__commonCache ??= new Set(hanOf("euc-jp", range(0xb0, 0xcf), range(0xa1, 0xfe))))
}

/**
 * The rare Han chars of a text with many different Han chars, when it has several outside the
 * common ones, like 國; else none.
 *
 * @param {string} t
 */
function manyRare(t) {
    const han = [...new Set(t)].filter((c) => HAN.test(c))
    const rare = han.filter((c) => !commonHan().has(c))
    return han.length >= 10 && rare.length >= 2 ? rare : []
}

// Chars and words that lean Chinese, as Japanese hardly uses them
const ZH_WORDS =
    /[哦呀很麼們耶欸嘛嘅]|謝謝|這個|什麼|怎麼|沒有|因為|如果|喜歡|真的|頻道|資訊|電視|隨選|寰宇|吐槽|全網|網友|訂閱|關注|台灣|臺灣|繁體|簡體|正體|毛澤東|江澤民|中共|共產黨|央視|川普|有限公司|有限責任公司|股份/

// Taiwan pages are let through
const TAIWAN = /^zh[-_](hant[-_])?tw$/i

const KANA = /[\u3040-\u30ff\uff65-\uff9f]/

/**
 * Why a text is Chinese, or null: text without kana has a Chinese-only char, a Chinese-leaning
 * word, a full-width comma or many rare kanji; text with kana has a kana-free run with two
 * Chinese-only chars; or the lang is zh.
 *
 * @param {string} t
 * @param {string} [lang]
 * @returns {Hit | null}
 */
function chineseHit(t, lang = "") {
    if (TAIWAN.test(lang) || !HAN.test(t)) return null
    if (/^zh/i.test(lang)) return { rule: "lang", hit: lang }
    /** @param {Hit["rule"]} rule @param {string[]} chars */
    const by = (rule, chars) => (chars.length ? { rule, hit: chars.slice(0, 8).join("") } : null)
    if (KANA.test(t)) {
        const run = t
            .split(KANA)
            .map(chineseOnly)
            .find((c) => c.length >= 2)
        return run ? by("kana", run) : null
    }
    const word = ZH_WORDS.exec(t)?.[0]

    // Japanese writes 、 where Chinese writes ，
    return (
        by("chars", chineseOnly(t)) ??
        (word ? { rule: "word", hit: word } : null) ??
        (t.includes("，") ? { rule: "comma", hit: "，" } : null) ??
        by("rare", manyRare(t))
    )
}

/**
 * Whether a text is Chinese; see `chineseHit`.
 *
 * @param {string} t
 * @param {string} [lang]
 */
function isChinese(t, lang = "") {
    return chineseHit(t, lang) !== null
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

// Pinyin syllables that names use, ü written v or u as in "lv" or "lue"; longest first
const PINYIN = `a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca
cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chuai
chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo da dai dan dang dao de dei deng di
dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen feng fo
fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han
hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie
jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke ken keng kong kou ku kua kuai kuan
kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu long
lou lu luan lun luo lv lve lue ma mai man mang mao mei men meng mi mian miao mie min ming miu mo
mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nu nuan nuo
nv nve nue o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian
qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru ruan
rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi
shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang
tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo
wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying
yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhen
zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo`
    .split(/\s+/)
    .sort((a, b) => b.length - a.length)

// Syllables with and without an initial; one without comes only first, like "ou" in "ouyang"
const [INITIAL, BARE] = [
    PINYIN.filter((p) => !/^[aeo]/.test(p)),
    PINYIN.filter((p) => /^[aeo]/.test(p)),
].map((l) => l.join("|"))

// A word of one or two pinyin syllables, as Chinese names are, like "xiaoming" or "ouyang"
const PINYIN_WORD = new RegExp(`^(?:(?:${BARE})(?:${INITIAL})?|(?:${INITIAL}){1,2})$`)

// One mora of romaji in Hepburn, Kunrei or as typed: a syllable, a moraic n, the first of a
// doubled consonant, or an h that lengthens an o, as in "ohno"
const MORA =
    "(?:[kgnhbpmr](?:y?[aueo]|i)|[sz]y?[aueo]|s(?:h[auio]|i)|j[auio]|zi|ty?[aueo]|t(?:i|su)|ch[auio]|d[aeo]|fu|y[auo]|w[ao]|[aiueo]|n(?![aiueoy])|nn|m(?=[bpm])|([kstpgzdbcfh])(?=\\1)|t(?=ch)|(?<=o)h(?![aiueoy]))"

// A word of two or more morae of romaji, without vowel pairs Japanese names rarely have
const ROMAJI_WORD = new RegExp(
    `^(?!.*(?:ia|uan|(?<!y)ua|(?<![szrt])uo|shuo|(?<![sc])hui|[gd]ui))(?:${MORA}){2,}$`,
)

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
