// Well-known brands based in China, for any shopping site to match in a product title.
// This lists where a company is based, not where its products are assembled.
// Anker in particular has recalled power banks in Japan since 2024 over fire risk.

// Latin names: whole words in any case; use only letters, digits, spaces and hyphens.
const BRAND_NAMES = [
    // Phones and computers
    "xiaomi",
    "redmi",
    "huawei",
    "oppo",
    "vivo",
    "realme",
    "oneplus",
    "iqoo",
    "meizu",
    "nubia",
    "zte",
    "transsion",
    "tecno",
    "infinix",
    "oraimo",
    "ulefone",
    "doogee",
    "blackview",
    "chuwi",
    "teclast",
    "lenovo",

    // Chargers, audio and accessories
    "anker",
    "soundcore",
    "eufy",
    "ugreen",
    "baseus",
    "aukey",
    "ravpower",
    "sharge",
    "charmast",
    "tp-link",
    "qcy",
    "edifier",
    "soundpeats",
    "tronsmart",
    "haylou",
    "1more",

    // Cameras, drones and mobility
    "dji",
    "insta360",
    "zhiyun",
    "hikvision",
    "dahua",
    "imou",
    "autel",
    "ninebot",
    "segway",
    "kingsmith",
    "walkingpad",
    "byd",
    "zeekr",

    // Home and appliances
    "tcl",
    "hisense",
    "haier",
    "midea",
    "roborock",
    "dreame",
    "ecovacs",
    "tineco",
    "narwal",
    "mijia",
    "yeelight",
    "aqara",
    "tuya",
    "govee",
    "hoto",
    "switchbot",
    "meross",
    "kumori",

    // Power stations and 3D printers
    "jackery",
    "ecoflow",
    "bluetti",
    "anycubic",
    "creality",
    "elegoo",
    "bambu lab",

    // Shops
    "shein",
    "temu",
]

// Japanese spellings, matched anywhere in the title.
const BRAND_KANA = [
    "シャオミ",
    "ファーウェイ",
    "レノボ",
    "ハイセンス",
    "ハイアール",
    "ロボロック",
    "ユーグリーン",
    "ワンプラス",
    "エコバックス",
    "クモリ",
]

// Names that are also common words, so only the exact capitals count.
const BRAND_CAPS = ["HONOR", "AQUA", "POCO"]

const BRAND_REGEX = new RegExp(`\\b(?:${BRAND_NAMES.join("|")})\\b|${BRAND_KANA.join("|")}`, "i")
const BRAND_CAPS_REGEX = new RegExp(`\\b(?:${BRAND_CAPS.join("|")})\\b`)

/**
 * Whether a product title names a well-known China-based brand.
 * @param {string} title
 */
function isBrand(title) {
    return BRAND_REGEX.test(title) || BRAND_CAPS_REGEX.test(title)
}
