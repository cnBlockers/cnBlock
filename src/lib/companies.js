// China-linked companies: founded in China or run mainly from there, wherever they file
// their papers. A stake alone does not count, so Western studios with Tencent money stay.
// Each entry lists what the checks in match.js look for: its sites, its names per genre
// and the names game stores show for it.

/** @typedef {"electronics" | "games" | "ai" | "social" | "shopping" | "companies"} Genre */
/** @typedef {Record<Genre, boolean>} Genres */

/** The genres, in the order the options list them. */
const GENRES = /** @type {Genre[]} */ ([
    "electronics",
    "games",
    "ai",
    "social",
    "shopping",
    "companies",
])

/**
 * A spelling of a name. Latin ones use letters, digits, spaces and hyphens and count as whole words
 * in any case; others, like kana and Han, match anywhere. `caps` ones count only in exact capitals.
 * `weak` ones have other meanings too, so they count only in product titles, or in text that has a
 * second sign: another listed name, a word for China (`CHINA`) or one of the company's own
 * `signs`.
 *
 * @typedef {string | { name: string; caps?: boolean; weak?: boolean }} Spelling
 */

/**
 * A company with its sites (matched with subdomains), its names per genre, its names as game stores
 * show them (legal endings like Ltd are ignored there) and its signs: words that are no reason to
 * hide alone, but back up its weak names.
 *
 * @typedef {{
 *     company: string
 *     note?: string
 *     domains?: string[]
 *     studios?: string[]
 *     signs?: Spelling[]
 * } & Partial<Record<Genre, Spelling[]>>} Company
 */

/** Words for China, which back up any weak name. */
const CHINA = /** @type {Spelling[]} */ ([
    "中国",
    "中華",
    { name: "China", caps: true },
    { name: "Chinese", caps: true },
])

/** @type {Company[]} */
const COMPANIES = [
    // Platforms, social and media
    {
        company: "Tencent",
        domains: [
            "qq.com",
            "tencent.com",
            "tencentcloud.com",
            "tencentmusic.com",
            "kugou.com",
            "wechat.com",
        ],
        studios: [
            "Tencent",
            "Tencent Games",
            "Level Infinite",
            "TiMi Studio Group",
            "LightSpeed Studios",
        ],
        games: ["tencent games", "honor of kings"],
        ai: ["hunyuan"],
        social: ["wechat", "weixin", "微信", "ウィーチャット"],
        companies: ["tencent", "腾讯", "騰訊", "テンセント"],
    },
    {
        company: "ByteDance",
        domains: [
            "bytedance.com",
            "douyin.com",
            "tiktok.com",
            "toutiao.com",
            "ixigua.com",
            "capcut.com",
            "larksuite.com",
            "doubao.com",
        ],
        studios: ["Nuverse"],
        ai: [
            "doubao",
            "seedance",
            "seedream",
            "豆包",
            "coze",
            "gauth",
            // Also a Spanish word and a given name
            { name: "Trae", caps: true, weak: true },
            { name: "Cici", caps: true, weak: true },
        ],
        social: [
            "tiktok",
            "douyin",
            "capcut",
            "lemon8",
            "hypic",
            "抖音",
            "ティックトック",
            // Also a bird
            { name: "Lark", caps: true, weak: true },
        ],
        companies: ["bytedance", "バイトダンス"],
    },
    {
        company: "Alibaba",
        domains: [
            "alibaba.com",
            "alibaba.co.jp",
            "taobao.com",
            "tmall.com",
            "1688.com",
            "aliexpress.com",
            "alibabacloud.com",
            "aliyun.com",
            "dingtalk.com",
            "dingtalk.jp",
            "dingtalk.co.jp",
            "cainiao.com",
            "youku.com",
            "ucweb.com",
        ],
        ai: ["qwen", "tongyi", "通义千问", "通義千問"],
        shopping: ["aliexpress", "taobao", "tmall", "淘宝", "淘寶", "タオバオ"],
        companies: [
            "alibaba",
            "阿里巴巴",
            "アリババグループ",
            "アリババ・グループ",
            "アリババ集団",
            "アリババクラウド",
            "アリババ・クラウド",
            "アリババ株",
            // Also a tale, characters, songs, shops and goods
            { name: "アリババ", weak: true },
        ],
        signs: [
            "決算",
            "株価",
            "株主",
            "ジャック・マー",
            "馬雲",
            "1688",
            "菜鳥",
            { name: "AI", caps: true },
            { name: "EC", caps: true },
        ],
    },
    { company: "Ant Group", shopping: ["alipay"] },
    {
        company: "Baidu",
        domains: ["baidu.com", "baidu.jp", "baidu.co.jp", "simeji.me"],
        ai: ["文心一言", { name: "ERNIE", caps: true }],
        companies: ["baidu", "バイドゥ"],
    },
    {
        company: "NetEase",
        domains: ["netease.com", "163.com", "youdao.com", "lofter.com"],
        studios: ["NetEase", "NetEase Games"],
        games: [
            "netease",
            "naraka bladepoint",
            "sea of remnants",
            "ネットイース",
            "荒野行動",
            "第五人格",
            "シー オブ レムナンツ",
            "marvel rivals",
            "where winds meet",
            // A whole word, so a version like Identity V2 does not match
            { name: "Identity V", caps: true },
        ],
    },
    {
        company: "Bilibili",
        domains: ["bilibili.com", "bilibili.tv", "bilibili.co.jp"],
        social: ["bilibili"],
    },
    {
        company: "Kuaishou",
        domains: ["kuaishou.com", "kling.ai"],
        ai: ["kling ai"],
        social: ["kuaishou"],
    },
    { company: "Weibo", domains: ["weibo.com"], social: ["weibo"] },
    { company: "Mihuashi", domains: ["mihuashi.com"] },
    { company: "Afdian", domains: ["afdian.com", "ifdian.net"] },
    { company: "Zhihu", domains: ["zhihu.com"], social: ["zhihu"] },
    { company: "Xiaohongshu", social: ["xiaohongshu", "rednote", "小红书", "小紅書"] },
    { company: "iQIYI", domains: ["iqiyi.com"] },
    { company: "Sohu", domains: ["sohu.com"] },
    { company: "BIGO", domains: ["bigo.tv", "likee.video"] },
    { company: "China Media Group", domains: ["cctv.com", "cgtn.com"] },
    { company: "Meitu", domains: ["meitu.com"], social: ["meitu", "beautyplus", "beautycam"] },

    // AI
    {
        company: "DeepSeek",
        domains: ["deepseek.com"],
        ai: ["deepseek", "ディープシーク", "深度求索"],
    },
    {
        company: "Moonshot AI",
        domains: ["kimi.com", "moonshot.ai"],
        ai: ["kimi k2", "moonshot ai"],
    },
    { company: "Zhipu", domains: ["z.ai"], ai: ["chatglm", "glm-4", "glm-5", "zhipu"] },
    {
        company: "MiniMax",
        domains: ["minimax.io", "hailuo.ai"],
        // MiniMax search is a game tree method, not the company
        ai: ["hailuo", { name: "MiniMax(?! (?:search|algorithm|tree))", caps: true }],
    },
    { company: "Baichuan", ai: ["baichuan"] },
    { company: "Shanghai AI Laboratory", ai: ["internlm"] },
    { company: "StepFun", ai: ["stepfun"] },
    { company: "Notta", ai: ["notta"] },
    { company: "ShengShu", ai: ["vidu"] },
    { company: "AIsphere", ai: ["pixverse"] },

    // Shopping and services
    { company: "JD.com", domains: ["jd.com"] },
    {
        company: "PDD",
        domains: ["pinduoduo.com", "temu.com", "temu.jp", "temu.co.jp"],
        shopping: ["pinduoduo", "temu", "拼多多"],
    },
    { company: "SHEIN", domains: ["shein.com", "romwe.com"], shopping: ["shein"] },
    { company: "Cider", domains: ["shopcider.com"] },
    { company: "YesStyle", domains: ["yesstyle.com"] },
    { company: "Halara", domains: ["halara.com"] },
    { company: "DHgate", domains: ["dhgate.com"] },
    { company: "Banggood", domains: ["banggood.com"] },
    {
        company: "Meituan",
        domains: ["meituan.com", "dianping.com", "keeta.com"],
        shopping: ["meituan"],
    },
    { company: "Trip.com", domains: ["trip.com", "ctrip.com"] },
    { company: "Futu", domains: ["futunn.com", "moomoo.com"] },
    { company: "UP Fintech", domains: ["itigerup.com"] },
    { company: "Kanzhun", domains: ["zhipin.com"] },
    { company: "Hello Group", domains: ["immomo.com"] },
    { company: "Cheetah Mobile", domains: ["cmcm.com"] },
    { company: "Kingsoft", domains: ["wps.com", "kingsoft.jp"] },
    {
        company: "Wondershare",
        domains: ["wondershare.com", "wondershare.jp", "wondershare.co.jp"],
        companies: [
            "wondershare",
            "filmora",
            "フィモーラ",
            "pdfelement",
            "recoverit",
            "uniconverter",
        ],
    },

    // Software that writes many Japanese how-to pages
    { company: "EaseUS", domains: ["easeus.com"], companies: ["easeus", "イーザス"] },
    { company: "AOMEI", domains: ["aomeitech.com", "aomei.jp"], companies: ["aomei"] },
    { company: "iMyFone", domains: ["imyfone.com"], companies: ["imyfone"] },
    {
        company: "Apowersoft",
        domains: ["apowersoft.com", "apowersoft.jp"],
        companies: ["apowersoft"],
    },
    { company: "DVDFab", companies: ["dvdfab"] },
    { company: "Digiarty", domains: ["digiarty.com"], companies: ["digiarty", "videoproc"] },

    // Phones and computers
    {
        company: "Xiaomi",
        domains: ["mi.com", "xiaomi.com"],
        electronics: [
            "xiaomi",
            "redmi",
            "mijia",
            "シャオミ",
            { name: "POCO", caps: true, weak: true },
        ],
    },
    { company: "Huawei", domains: ["huawei.com"], electronics: ["huawei", "ファーウェイ"] },
    { company: "Honor", electronics: [{ name: "HONOR", caps: true, weak: true }] },
    { company: "OPPO", electronics: ["oppo", "oneplus", "ワンプラス"] },
    { company: "vivo", electronics: [{ name: "vivo", weak: true }, "iqoo"] },
    { company: "realme", electronics: ["realme"] },
    { company: "Meizu", electronics: ["meizu"] },
    {
        company: "ZTE",
        electronics: [
            { name: "ZTE", caps: true },
            { name: "nubia", weak: true },
        ],
    },
    {
        company: "Transsion",
        electronics: ["transsion", { name: "tecno", weak: true }, "infinix", "oraimo"],
    },
    { company: "Ulefone", electronics: ["ulefone"] },
    { company: "Doogee", electronics: ["doogee"] },
    { company: "Blackview", electronics: ["blackview"] },
    { company: "Chuwi", electronics: ["chuwi"] },
    { company: "Teclast", electronics: ["teclast"] },
    { company: "Lenovo", domains: ["lenovo.com"], electronics: ["lenovo", "レノボ"] },
    { company: "Unihertz", electronics: ["unihertz"] },
    { company: "MINISFORUM", electronics: ["minisforum", "ミニスフォーラム"] },
    { company: "Beelink", electronics: ["beelink", { name: "ビーリンク", weak: true }] },
    { company: "GMKtec", electronics: ["gmktec"] },
    { company: "AYANEO", electronics: ["ayaneo", "アヤネオ"] },
    { company: "GPD", electronics: [{ name: "GPD", caps: true, weak: true }] },
    { company: "Anbernic", electronics: ["anbernic"] },
    { company: "8BitDo", electronics: ["8bitdo"] },
    { company: "GameSir", electronics: ["gamesir"] },
    { company: "XPPen", electronics: ["xp-pen", "xppen"] },
    { company: "Huion", electronics: ["huion"] },
    { company: "NuPhy", electronics: ["nuphy"] },
    { company: "Royal Kludge", electronics: ["royal kludge"] },
    { company: "Redragon", electronics: ["redragon"] },
    { company: "Tenda", electronics: [{ name: "tenda", weak: true }] },
    { company: "ORICO", electronics: [{ name: "ORICO", caps: true, weak: true }] },

    // Chargers, audio and accessories
    {
        company: "Anker",
        note: "Since 2023, more than 5 recalls in Japan, most over fire risk",
        domains: ["anker.com", "anker-in.com", "ankerjapan.com", "soundcore.com", "eufy.com"],
        electronics: ["anker", "soundcore", "eufy"],
    },
    { company: "UGREEN", electronics: ["ugreen", "ユーグリーン"] },
    { company: "Baseus", electronics: ["baseus"] },
    { company: "Aukey", electronics: ["aukey"] },
    { company: "RAVPower", electronics: ["ravpower"] },
    { company: "Sharge", electronics: ["sharge"] },
    { company: "Charmast", electronics: ["charmast"] },
    { company: "TP-Link", domains: ["tp-link.com"], electronics: ["tp-link"] },
    { company: "QCY", electronics: [{ name: "QCY", caps: true }] },
    { company: "Edifier", electronics: ["edifier"] },
    { company: "SoundPEATS", electronics: ["soundpeats"] },
    { company: "Tronsmart", electronics: ["tronsmart"] },
    { company: "Haylou", electronics: ["haylou"] },
    { company: "1MORE", electronics: ["1more"] },
    { company: "EarFun", electronics: ["earfun"] },
    { company: "Oladance", electronics: ["oladance"] },
    { company: "FiiO", electronics: ["fiio", "フィーオ"] },
    { company: "Zepp Health", electronics: ["amazfit", "アマズフィット"] },
    { company: "XGIMI", electronics: ["xgimi"] },
    { company: "Dangbei", electronics: ["dangbei", "ダンベイ"] },

    // Cameras, drones and mobility
    { company: "DJI", domains: ["dji.com"], electronics: [{ name: "DJI", caps: true }] },
    { company: "Insta360", domains: ["insta360.com"], electronics: ["insta360"] },
    { company: "Zhiyun", electronics: ["zhiyun"] },
    { company: "Hikvision", domains: ["hikvision.com"], electronics: ["hikvision"] },
    { company: "Dahua", electronics: ["dahua", "imou"] },
    { company: "Autel", electronics: [{ name: "autel", weak: true }] },
    { company: "Segway-Ninebot", electronics: ["ninebot", { name: "segway", weak: true }] },
    { company: "Kingsmith", electronics: ["kingsmith", "walkingpad"] },
    { company: "BYD", electronics: [{ name: "BYD", caps: true }] },
    { company: "Zeekr", electronics: ["zeekr"] },
    { company: "Xpeng", electronics: ["xpeng"] },
    { company: "NIO", electronics: [{ name: "NIO", caps: true, weak: true }] },
    { company: "Li Auto", electronics: ["li auto"] },
    { company: "Yadea", electronics: ["yadea"] },
    { company: "NIU", electronics: [{ name: "NIU", caps: true, weak: true }] },
    { company: "Ulanzi", electronics: ["ulanzi"] },
    { company: "Neewer", electronics: ["neewer"] },
    { company: "SmallRig", electronics: ["smallrig", "スモールリグ"] },
    { company: "Godox", electronics: ["godox", "ゴドックス"] },

    // Home and appliances
    { company: "TCL", electronics: [{ name: "TCL", caps: true }] },
    { company: "Hisense", electronics: ["hisense", "ハイセンス"] },
    {
        company: "Haier",
        electronics: ["haier", "ハイアール", { name: "AQUA", caps: true, weak: true }],
    },
    { company: "Midea", electronics: ["midea"] },
    { company: "Roborock", domains: ["roborock.com"], electronics: ["roborock", "ロボロック"] },
    { company: "Dreame", domains: ["dreametech.com", "dreametech.jp"], electronics: ["dreame"] },
    { company: "Ecovacs", electronics: ["ecovacs", "tineco", "エコバックス"] },
    { company: "Narwal", electronics: ["narwal"] },
    { company: "Yeelight", electronics: ["yeelight"] },
    { company: "Aqara", electronics: ["aqara"] },
    { company: "Tuya", domains: ["tuya.com"], electronics: [{ name: "tuya", weak: true }] },
    { company: "Govee", electronics: ["govee"] },
    { company: "HOTO", electronics: [{ name: "hoto", weak: true }] },
    { company: "SwitchBot", electronics: ["switchbot"] },
    { company: "Meross", electronics: ["meross"] },
    { company: "Viomi", electronics: ["viomi"] },
    { company: "Dreo", electronics: ["dreo", { name: "ドレオ", weak: true }] },
    { company: "Ulike", electronics: ["ulike"] },
    {
        company: "Kumori",
        note: "Rakuten's cross-border notice names China as its location",
        electronics: [
            { name: "kumori", weak: true },
            { name: "クモリ", weak: true },
        ],
    },

    // Power stations and 3D printers
    { company: "Jackery", electronics: ["jackery"] },
    { company: "EcoFlow", electronics: ["ecoflow"] },
    { company: "Bluetti", electronics: ["bluetti"] },
    { company: "Anycubic", electronics: ["anycubic"] },
    { company: "Creality", electronics: ["creality"] },
    { company: "Elegoo", electronics: ["elegoo"] },
    { company: "Bambu Lab", electronics: ["bambu lab"] },
    { company: "Flashforge", electronics: ["flashforge"] },
    { company: "Snapmaker", electronics: ["snapmaker"] },
    { company: "xTool", electronics: [{ name: "xTool", caps: true }] },

    // Games
    {
        company: "HoYoverse",
        studios: ["miHoYo", "HoYoverse", "Cognosphere"],
        games: [
            "hoyoverse",
            "mihoyo",
            "genshin",
            "genshin impact",
            "honkai",
            "zenless zone zero",
            "ミホヨ",
            "ホヨバ",
            "原神",
            "スターレイル",
            "ネクサスアニマ",
            "ゼンレスゾーンゼロ",
            "ゼンゼロ",
            "プチプラネット",
        ],
    },
    {
        company: "Kuro Games",
        domains: ["kurogames.com"],
        studios: ["Kuro Games"],
        games: ["kuro games", "wuthering waves", "鳴潮", "グレイレイヴン"],
    },
    {
        company: "Hypergryph",
        studios: ["Hypergryph", "Gryphline"],
        games: ["arknights", "アークナイツ"],
    },
    { company: "Manjuu", games: ["azur lane", "アズールレーン"] },
    { company: "Game Science", studios: ["Game Science"], games: ["black myth", "黒神話"] },
    {
        company: "Perfect World",
        studios: ["Perfect World", "Perfect World Games", "Hotta Studio"],
        games: ["tower of fantasy", "幻塔", "neverness to everness"],
    },
    {
        company: "Papergames",
        studios: ["Papergames", "Infold Games"],
        games: ["love and deepspace", "infinity nikki", "恋と深空", "インフィニティニキ"],
    },
    { company: "Sunborn", games: ["ドールズフロントライン", "少女前線"] },
    { company: "Bluepoch", games: ["リバース：1999", "リバース:1999"] },
    { company: "Cat Food Studio", games: ["mahjong soul", "雀魂", "じゃんたま"] },
    { company: "FirstFun", games: ["ラストウォー"] },
    { company: "Aurogon", games: ["ash echoes", "アッシュエコーズ"] },
    { company: "iDreamSky", games: ["strinova", "ストリノヴァ"] },
    { company: "Pan Studio", games: ["duet night abyss", "デュエットナイトアビス"] },
    {
        company: "Moonton",
        domains: ["moonton.com", "mobilelegends.com"],
        studios: ["Moonton"],
        games: ["mobile legends"],
    },
    { company: "Century Games", games: ["whiteout survival"] },
    {
        company: "S-GAME",
        studios: ["S-GAME", "S-GAME Studio", "S-GAME Publishing"],
        games: ["phantom blade zero"],
    },
    { company: "Seasun Games", studios: ["Seasun Games", "Amazing Seasun Games"] },
    {
        company: "Lilith Games",
        domains: ["lilith.com", "lilithgames.com"],
        studios: ["Lilith Games"],
        games: ["rise of kingdoms", "afk arena", "afk journey"],
    },
    { company: "Farlight Games", studios: ["Farlight Games"], games: ["farlight 84"] },
    {
        company: "IGG",
        domains: ["igg.com", "igg.jp"],
        games: ["lords mobile", "ロードモバイル"],
    },
    { company: "Yostar", studios: ["Yostar"] },
    { company: "XD", studios: ["XD"] },
    { company: "Shengqu Games", studios: ["Shengqu Games", "Shanda Games"] },
    { company: "Giant Network", studios: ["Giant Network"] },
    { company: "37 Interactive", studios: ["37 Interactive Entertainment", "37Games"] },
    { company: "FunPlus", studios: ["FunPlus", "FunPlus International"] },

    // Big independent studios; one-person releases don't count
    { company: "Pathea Games", studios: ["Pathea Games"] },
    { company: "Coconut Island Games", studios: ["Coconut Island Games"] },
    { company: "Gamera Game", studios: ["Gamera Game"] },
    { company: "Gamirror Games", studios: ["Gamirror Games"] },
]
