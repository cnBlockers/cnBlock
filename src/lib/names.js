// Names of China-linked products, games, AI models, apps and companies, to find in text.
// A company counts when it was founded in China or is run mainly from there.

/** @typedef {"electronics" | "games" | "ai" | "social" | "shopping" | "companies"} Genre */
/** @typedef {Record<Genre, boolean>} Genres */

/**
 * A matcher for a list of names. Latin names use letters, digits, spaces and hyphens only.
 * @param {object} names
 * @param {string[]} [names.words] Latin names that count as whole words in any case.
 * @param {string[]} [names.any] Names that match anywhere, like kana and Han.
 * @param {string[]} [names.caps] Common words that count only in exact capitals.
 * @returns {(text: string) => boolean}
 */
function matcher({ words = [], any = [], caps = [] }) {
    // Digits may follow a word (Qwen3), and letters may follow a word ending in one (GLM-4V)
    const tail = (/** @type {string} */ w) => (/\d$/.test(w) ? "(?!\\d)" : "(?![a-z])")
    const tests = [
        words.length && new RegExp(`\\b(?:${words.map((w) => w + tail(w)).join("|")})`, "i"),
        any.length && new RegExp(any.join("|")),
        caps.length && new RegExp(`\\b(?:${caps.join("|")})\\b`),
    ].filter((r) => r instanceof RegExp)
    return (text) => tests.some((r) => r.test(text))
}

// Brand words that are also common words or places, so free text leaves them out
const COMMON_BRANDS = ["vivo", "tecno", "nubia", "segway", "autel", "tuya", "hoto", "kumori"]

/** @type {Record<Genre, (text: string) => boolean>} */
const NAME_TESTS = {
    // The brands of brands.js without common words; Temu and SHEIN are in shopping
    electronics: matcher({
        words: BRAND_NAMES.filter((n) => !["shein", "temu", ...COMMON_BRANDS].includes(n)),
        any: BRAND_KANA.filter((n) => n !== "クモリ"),
    }),

    games: matcher({
        words: [
            "genshin",
            "genshin impact",
            "honkai",
            "zenless zone zero",
            "wuthering waves",
            "arknights",
            "azur lane",
            "black myth",
            "tower of fantasy",
            "love and deepspace",
            "infinity nikki",
            "mobile legends",
            "honor of kings",
            "naraka bladepoint",
            "whiteout survival",
            "phantom blade zero",
            "kuro games",
            "sea of remnants",
            "hoyoverse",
            "mihoyo",
            "netease",
            "tencent games",
        ],
        any: [
            "原神",
            "スターレイル",
            "ネクサスアニマ",
            "ゼンレスゾーンゼロ",
            "ゼンゼロ",
            "プチプラネット",
            "ホヨバ",
            "シー オブ レムナンツ",
            "鳴潮",
            "アークナイツ",
            "アズールレーン",
            "黒神話",
            "荒野行動",
            "第五人格",
            "ミホヨ",
            "ネットイース",
        ],
        // A whole word, so a version like Identity V2 does not match
        caps: ["Identity V"],
    }),

    ai: matcher({
        words: [
            "qwen",
            "tongyi",
            "deepseek",
            "doubao",
            "seedance",
            "seedream",
            "kimi k2",
            "moonshot ai",
            "chatglm",
            "glm-4",
            "glm-5",
            "zhipu",
            "hunyuan",
            "hailuo",
            "baichuan",
            "internlm",
            "kling ai",
            "stepfun",
            "notta",
        ],
        any: ["通义千问", "通義千問", "文心一言", "ディープシーク", "豆包", "深度求索"],
        // MiniMax search is a game tree method, not the company
        caps: ["ERNIE", "MiniMax(?! (?:search|algorithm|tree))"],
    }),

    social: matcher({
        words: [
            "tiktok",
            "douyin",
            "wechat",
            "weixin",
            "bilibili",
            "weibo",
            "xiaohongshu",
            "rednote",
            "capcut",
            "lemon8",
            "kuaishou",
            "zhihu",
        ],
        any: ["抖音", "微信", "小红书", "小紅書", "ティックトック", "ウィーチャット"],
    }),

    shopping: matcher({
        words: ["aliexpress", "taobao", "tmall", "alipay", "pinduoduo", "meituan", "temu", "shein"],
        any: ["淘宝", "淘寶", "拼多多", "タオバオ"],
    }),

    companies: matcher({
        words: ["tencent", "bytedance", "alibaba", "baidu"],
        any: ["腾讯", "騰訊", "阿里巴巴", "テンセント", "バイトダンス", "アリババ", "バイドゥ"],
    }),
}

/** The genres, in the order the options list them. */
const GENRES = /** @type {Genre[]} */ (Object.keys(NAME_TESTS))

/**
 * Whether text names something China-linked in one of the genres.
 * @param {string} text
 * @param {Genre[]} genres
 */
function isName(text, genres) {
    return genres.some((g) => NAME_TESTS[g](text))
}
