// China-linked companies: founded in China or run mainly from there, wherever they file
// their papers. A stake alone does not count, so Western studios with Tencent money stay.
// Each entry lists what the checks in match.js look for: its sites, its names per genre
// and the names game stores show for it.

/** @typedef {"electronics" | "pc" | "games" | "ai" | "social" | "shopping" | "companies"} Genre */
/** @typedef {Record<Genre, boolean>} Genres */

/** The genres, in the order the options list them. */
const GENRES = /** @type {Genre[]} */ ([
    "electronics",
    "pc",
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
            "joox.com",
            "levelinfinite.com",
        ],
        studios: [
            "Tencent",
            "Tencent Games",
            "Level Infinite",
            "TiMi Studio Group",
            "LightSpeed Studios",
        ],
        games: ["tencent games", "honor of kings"],
        ai: ["hunyuan", "yuanbao", "腾讯元宝"],
        social: ["wechat", "weixin", "微信", "ウィーチャット", "joox"],
        companies: ["tencent", "腾讯", "騰訊", "テンセント"],
    },
    {
        company: "ByteDance",
        domains: [
            "bytedance.com",
            "joinbytedance.com",
            "douyin.com",
            "tiktok.com",
            "toutiao.com",
            "ixigua.com",
            "capcut.com",
            "lemon8-app.com",
            "larksuite.com",
            "doubao.com",
            "dola.com",
            "gauthmath.com",
            "byteplus.com",
            "volcengine.com",
            "oceanengine.com",
            "picoxr.com",
            "fanqienovel.com",
            "fizzo.org",
        ],
        studios: ["Nuverse"],
        ai: [
            "doubao",
            "seedance",
            "seedream",
            "豆包",
            "coze",
            "gauth",
            "dreamina",
            "byteplus",
            "volcengine",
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
            "feishu",
            "抖音",
            "飞书",
            "剪映",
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
            "qwen.ai",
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
    {
        company: "Ant Group",
        domains: ["antgroup.com", "alipay.com"],
        shopping: ["alipay", "支付宝"],
    },
    {
        company: "Baidu",
        domains: ["baidu.com", "baidu.jp", "baidu.co.jp", "simeji.me"],
        ai: ["文心一言", { name: "ERNIE", caps: true }],
        // Not the shrine visits お百度 and 百度参り
        companies: ["baidu", "(?<!お)百度(?!参|詣)", "バイドゥ"],
    },
    {
        company: "NetEase",
        domains: ["netease.com", "neteasegames.com", "163.com", "youdao.com", "lofter.com"],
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
            "once human",
            // A whole word, so a version like Identity V2 does not match
            { name: "Identity V", caps: true },
            // Also a Sanskrit word and a given name
            { name: "Ananta", caps: true, weak: true },
        ],
        companies: ["网易", "網易"],
    },
    {
        company: "Bilibili",
        domains: ["bilibili.com", "bilibili.tv", "bilibili.co.jp", "hdslb.com"],
        social: ["bilibili", "哔哩哔哩"],
    },
    {
        company: "Kuaishou",
        domains: ["kuaishou.com", "kling.ai", "klingai.com"],
        ai: ["kling ai"],
        // Also a word for quick
        social: ["kuaishou", { name: "快手", weak: true }],
    },
    { company: "Weibo", domains: ["weibo.com"], social: ["weibo", "微博"] },
    { company: "Mihuashi", domains: ["mihuashi.com"] },
    { company: "Afdian", domains: ["afdian.com", "ifdian.net"] },
    { company: "Zhihu", domains: ["zhihu.com"], social: ["zhihu"] },
    {
        company: "Xiaohongshu",
        domains: ["xiaohongshu.com", "rednote.com"],
        social: ["xiaohongshu", "rednote", "小红书", "小紅書"],
    },
    { company: "iQIYI", domains: ["iqiyi.com"], social: ["iqiyi", "爱奇艺"] },
    { company: "Sohu", domains: ["sohu.com"] },
    { company: "BIGO", domains: ["bigo.tv", "bigo.sg", "likee.video"] },
    { company: "China Media Group", domains: ["cctv.com", "cgtn.com"] },
    {
        company: "Meitu",
        domains: ["meitu.com", "meituxiuxiu.com", "wink.ai", "designkit.com", "roboneo.com"],
        social: ["meitu", "beautyplus", "beautycam", "美图秀秀"],
    },

    // AI
    {
        company: "DeepSeek",
        note: "Korea found in 2025 that it sent user prompts to Beijing without consent",
        domains: ["deepseek.com"],
        ai: ["deepseek", "ディープシーク", "深度求索"],
    },
    {
        company: "Moonshot AI",
        domains: ["kimi.com", "kimi.ai", "moonshot.ai"],
        ai: ["kimi k2", "moonshot ai"],
    },
    {
        company: "Zhipu",
        domains: ["z.ai"],
        ai: ["chatglm", "glm-4", "glm-5", "zhipu", "智谱"],
    },
    {
        company: "MiniMax",
        domains: ["minimax.io", "minimaxi.com", "hailuo.ai", "talkie-ai.com"],
        ai: [
            "hailuo",
            // MiniMax search is a game tree method, not the company
            { name: "MiniMax(?! (?:search|algorithm|tree))", caps: true },
            { name: "Talkie", caps: true, weak: true },
        ],
    },
    { company: "Baichuan", domains: ["baichuan-ai.com"], ai: ["baichuan", "百川智能"] },
    { company: "Shanghai AI Laboratory", ai: ["internlm", "internvl", "mineru"] },
    { company: "StepFun", domains: ["stepfun.com"], ai: ["stepfun", "阶跃星辰"] },
    { company: "Notta", ai: ["notta"] },
    { company: "ShengShu", domains: ["vidu.com"], ai: ["vidu"] },
    { company: "AIsphere", domains: ["pixverse.ai"], ai: ["pixverse"] },
    { company: "01.AI", domains: ["01.ai"], ai: ["零一万物"] },
    {
        company: "SenseTime",
        domains: ["sensetime.com"],
        ai: ["sensetime", "sensenova", "商汤", "センスタイム"],
    },
    { company: "iFlytek", domains: ["iflytek.com"], ai: ["iflytek", "科大讯飞", "讯飞星火"] },
    {
        company: "Manus",
        domains: ["manus.im", "manus.ai"],
        // Also a Latin word and a given name
        ai: [{ name: "Manus", caps: true, weak: true }],
    },

    // Shopping and services
    { company: "JD.com", domains: ["jd.com"], shopping: ["京东", "京東"] },
    {
        company: "PDD",
        domains: ["pinduoduo.com", "temu.com", "temu.jp", "temu.co.jp"],
        shopping: ["pinduoduo", "temu", "whaleco", "拼多多"],
    },
    { company: "SHEIN", domains: ["shein.com", "romwe.com"], shopping: ["shein", "希音"] },
    { company: "Cider", domains: ["shopcider.com"] },
    { company: "YesStyle", domains: ["yesstyle.com"] },
    { company: "Halara", domains: ["halara.com", "thehalara.jp"] },
    { company: "DHgate", domains: ["dhgate.com"], shopping: ["dhgate", "敦煌网"] },
    { company: "Banggood", domains: ["banggood.com"], shopping: ["banggood"] },
    {
        company: "Meituan",
        domains: ["meituan.com", "dianping.com", "keeta.com"],
        shopping: ["meituan", "美团"],
    },
    { company: "Trip.com", domains: ["trip.com", "ctrip.com"], shopping: ["ctrip", "携程"] },
    {
        company: "Futu",
        domains: ["futunn.com", "moomoo.com"],
        companies: ["futu", "moomoo", "富途"],
    },
    {
        company: "UP Fintech",
        domains: ["itigerup.com", "itiger.com"],
        companies: ["tiger brokers", "老虎證券", "老虎证券"],
    },
    { company: "Kanzhun", domains: ["zhipin.com"], companies: ["BOSS直聘"] },
    { company: "Hello Group", domains: ["immomo.com", "hellogroup.com"] },
    { company: "Cheetah Mobile", domains: ["cmcm.com"] },
    {
        company: "Kingsoft",
        domains: ["wps.com", "wps365.jp", "kingsoft.jp"],
        companies: ["kingsoft", "キングソフト", "wps office"],
    },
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
    {
        company: "EaseUS",
        domains: ["easeus.com", "easeus.jp"],
        companies: ["easeus", "イーザス"],
    },
    {
        company: "AOMEI",
        domains: ["aomeitech.com", "aomei.jp", "diskpart.com"],
        companies: ["aomei"],
    },
    {
        company: "iMyFone",
        domains: ["imyfone.com"],
        companies: ["imyfone", "lockwiper", "anyrecover", "fixppo"],
    },
    {
        company: "Apowersoft",
        domains: ["apowersoft.com", "apowersoft.jp"],
        companies: ["apowersoft", "gitmind"],
    },
    {
        company: "DVDFab",
        domains: ["dvdfab.org"],
        companies: ["dvdfab", "streamfab", "musicfab"],
    },
    {
        company: "Digiarty",
        domains: ["digiarty.com", "videoproc.com", "aiarty.com"],
        companies: ["digiarty", "videoproc", "aiarty"],
    },
    {
        company: "Tenorshare",
        domains: ["tenorshare.com", "tenorshare.net", "tenorshare.jp"],
        companies: ["tenorshare", "4ddig", "reiboot", "4ukey", "ultdata"],
    },
    {
        company: "Aiseesoft",
        domains: ["aiseesoft.com", "aiseesoft.jp"],
        companies: ["aiseesoft", "fonelab"],
    },
    { company: "FonePaw", domains: ["fonepaw.com"], companies: ["fonepaw"] },
    { company: "Leawo", domains: ["leawo.org"], companies: ["leawo", "cleverget"] },
    { company: "ZWSOFT", domains: ["zwsoft.com", "zwsoft.co.jp"], companies: ["zwsoft", "zwcad"] },

    // Phones, tablets and screens
    {
        company: "Xiaomi",
        domains: ["mi.com", "xiaomi.com", "po.co"],
        electronics: [
            "xiaomi",
            "redmi",
            "mijia",
            "シャオミ",
            { name: "POCO", caps: true, weak: true },
        ],
    },
    { company: "Huawei", domains: ["huawei.com"], electronics: ["huawei", "ファーウェイ"] },
    {
        company: "Honor",
        domains: ["honor.com", "hihonor.com"],
        electronics: [{ name: "HONOR", caps: true, weak: true }],
    },
    {
        company: "OPPO",
        domains: ["oppo.com", "oneplus.com"],
        electronics: ["oppo", "oneplus", "ワンプラス"],
    },
    {
        company: "vivo",
        domains: ["vivo.com", "iqoo.com"],
        electronics: [{ name: "vivo", weak: true }, "iqoo"],
    },
    { company: "realme", domains: ["realme.com"], electronics: ["realme"] },
    { company: "Meizu", domains: ["meizu.com"], electronics: ["meizu", "flyme"] },
    {
        company: "ZTE",
        electronics: [
            { name: "ZTE", caps: true },
            { name: "nubia", weak: true },
            "redmagic",
            "レッドマジック",
        ],
    },
    {
        company: "Transsion",
        domains: ["transsion.com", "tecno-mobile.com", "infinixmobility.com", "itel-life.com"],
        electronics: [
            "transsion",
            { name: "tecno", weak: true },
            "infinix",
            "oraimo",
            { name: "itel", weak: true },
        ],
    },
    { company: "UMIDIGI", domains: ["umidigi.com"], electronics: ["umidigi"] },
    {
        company: "Black Shark",
        domains: ["blackshark.gg", "blackshark.cc"],
        electronics: [
            { name: "Black Shark", caps: true, weak: true },
            { name: "ブラックシャーク", weak: true },
        ],
    },
    { company: "Ulefone", domains: ["ulefone.com"], electronics: ["ulefone"] },
    { company: "Doogee", domains: ["doogee.com"], electronics: ["doogee"] },
    { company: "Blackview", domains: ["blackview.hk"], electronics: ["blackview"] },
    { company: "Unihertz", domains: ["unihertz.com"], electronics: ["unihertz"] },
    { company: "Onyx", domains: ["boox.com"], electronics: ["boox", { name: "文石", weak: true }] },
    {
        company: "XREAL",
        domains: ["xreal.com"],
        electronics: ["xreal", "nreal", "エックスリアル"],
    },
    { company: "Rokid", domains: ["rokid.com"], electronics: ["rokid", "ロキッド"] },
    { company: "INMO", electronics: [{ name: "INMO", caps: true, weak: true }] },
    { company: "DPVR", domains: ["dpvr.com"], electronics: [{ name: "DPVR", caps: true }] },
    { company: "GOOVIS", domains: ["goovis.com", "goovis.cn"], electronics: ["goovis"] },
    { company: "JMGO", domains: ["jmgo.com"], electronics: ["jmgo"] },
    { company: "Yaber", domains: ["yaber.com"], electronics: ["yaber"] },
    { company: "Divoom", domains: ["divoom.com"], electronics: ["divoom", "ディブーム"] },
    { company: "NIIMBOT", domains: ["niimbot.com"], electronics: ["niimbot"] },
    { company: "Phomemo", domains: ["phomemo.com"], electronics: ["phomemo"] },
    {
        company: "Vention",
        domains: ["ventiontech.com"],
        // Also a robot maker in Canada
        electronics: [{ name: "VENTION", weak: true }, "ベンション"],
    },

    // PCs, parts and peripherals
    { company: "Chuwi", domains: ["chuwi.com"], pc: ["chuwi"] },
    { company: "Teclast", domains: ["teclast.com"], pc: ["teclast"] },
    { company: "Lenovo", domains: ["lenovo.com"], pc: ["lenovo", "レノボ"] },
    {
        company: "MINISFORUM",
        domains: ["minisforum.com", "minisforum.jp"],
        pc: ["minisforum", "ミニスフォーラム"],
    },
    { company: "Beelink", pc: ["beelink", { name: "ビーリンク", weak: true }] },
    { company: "GMKtec", domains: ["gmktec.com"], pc: ["gmktec"] },
    {
        company: "AYANEO",
        domains: ["ayaneo.com"],
        pc: ["ayaneo", "aya neo", "アヤネオ"],
    },
    {
        company: "One-Netbook",
        domains: ["onexplayer.com"],
        pc: ["one-netbook", "onexplayer", "aokzoe", "エーオーケー・ゾーイ"],
    },
    {
        company: "MeLE",
        domains: ["mele.cn"],
        pc: [{ name: "MeLE", caps: true, weak: true }, "ハイメレ"],
    },
    {
        company: "GPD",
        domains: ["gpd.hk"],
        pc: [{ name: "GPD", caps: true, weak: true }],
    },
    { company: "Anbernic", domains: ["anbernic.com"], pc: ["anbernic"] },
    {
        company: "KTC",
        domains: ["ktc.cn"],
        // Also Kyoto Tool's brand
        pc: [{ name: "KTC", caps: true, weak: true }],
    },
    { company: "HKC", pc: [{ name: "HKC", caps: true, weak: true }] },
    { company: "INNOCN", domains: ["innocn.com"], pc: ["innocn"] },
    {
        company: "Titan Army",
        domains: ["titanarmy.com"],
        pc: [{ name: "titan army", weak: true }, "タイタンアーミー"],
    },
    { company: "XPPen", domains: ["xp-pen.com"], pc: ["xp-pen", "xppen"] },
    { company: "Huion", domains: ["huion.com"], pc: ["huion"] },
    { company: "Xencelabs", domains: ["xencelabs.com"], pc: ["xencelabs"] },
    { company: "8BitDo", domains: ["8bitdo.com"], pc: ["8bitdo"] },
    { company: "GameSir", domains: ["gamesir.com"], pc: ["gamesir"] },
    { company: "GuliKit", domains: ["gulikit.com"], pc: ["gulikit", "グリキット"] },
    { company: "Flydigi", domains: ["flydigi.com"], pc: ["flydigi"] },
    { company: "NuPhy", domains: ["nuphy.com"], pc: ["nuphy"] },
    { company: "Royal Kludge", domains: ["rkgaming.com"], pc: ["royal kludge"] },
    { company: "Redragon", pc: ["redragon"] },
    { company: "Varmilo", domains: ["varmilo.com"], pc: ["varmilo"] },
    { company: "EPOMAKER", domains: ["epomaker.com", "epomaker.jp"], pc: ["epomaker"] },
    { company: "MCHOSE", domains: ["mchose.store"], pc: ["mchose"] },
    { company: "MelGeek", domains: ["melgeek.com"], pc: ["melgeek"] },
    { company: "ONIKUMA", domains: ["onikuma.com"], pc: ["onikuma"] },
    { company: "Lofree", domains: ["lofree.co"], pc: ["lofree"] },
    {
        company: "Akko",
        domains: ["akkogear.com", "monsgeek.com"],
        // Also a given name
        pc: [{ name: "Akko", caps: true, weak: true }, "monsgeek"],
    },
    { company: "VGN", domains: ["vgnlab.com"], pc: [{ name: "VGN", caps: true }] },
    {
        company: "ATTACK SHARK",
        domains: ["attackshark.com"],
        pc: [{ name: "attack shark", weak: true }],
    },
    { company: "EMEET", domains: ["emeet.com"], pc: ["emeet"] },
    { company: "PCCOOLER", domains: ["pccooler.com"], pc: ["pccooler"] },
    { company: "JONSBO", domains: ["jonsbo.com"], pc: ["jonsbo"] },
    { company: "Ocypus", domains: ["ocypus.com"], pc: ["ocypus"] },
    { company: "DeepCool", domains: ["deepcool.com"], pc: ["deepcool"] },
    { company: "ID-COOLING", domains: ["idcooling.com"], pc: ["id-cooling"] },
    {
        company: "Colorful",
        domains: ["colorful.cn", "segotep.com"],
        pc: [{ name: "Colorful", caps: true, weak: true }, "segotep"],
    },
    { company: "Huntkey", domains: ["huntkey.com"], pc: ["huntkey"] },
    { company: "BIWIN", domains: ["biwin.com.cn"], pc: ["biwin"] },
    {
        company: "ORICO",
        domains: ["orico.cc"],
        pc: [{ name: "ORICO", caps: true, weak: true }],
    },
    {
        company: "TerraMaster",
        domains: ["terra-master.com"],
        pc: ["terramaster", "テラマスター"],
    },
    {
        company: "TP-Link",
        domains: ["tp-link.com", "tapo.com", "kasasmart.com", "omadanetworks.com"],
        pc: ["tp-link", "tapo"],
    },
    {
        company: "GL.iNet",
        domains: ["gl-inet.com"],
        pc: [{ name: "GL\\.iNet", caps: true }],
    },
    { company: "Ruijie", domains: ["ruijie.com", "ruijie.com.cn"], pc: ["ruijie"] },
    { company: "Tenda", pc: [{ name: "tenda", weak: true }] },
    { company: "Pantum", domains: ["pantum.com"], pc: ["pantum", "パンタム"] },
    { company: "CZUR", domains: ["czur.com"], pc: [{ name: "CZUR", caps: true }] },

    // Chargers, audio and accessories
    {
        company: "Anker",
        note: "Since 2023, more than 5 recalls in Japan, most over fire risk",
        domains: [
            "anker.com",
            "anker-in.com",
            "ankerjapan.com",
            "soundcore.com",
            "eufy.com",
            "seenebula.com",
        ],
        electronics: [
            "anker",
            "soundcore",
            "eufy",
            // Also a cloud in space
            { name: "Nebula", caps: true, weak: true },
        ],
    },
    {
        company: "UGREEN",
        domains: ["ugreen.com", "ugreen.jp"],
        electronics: ["ugreen", "ユーグリーン", "nexode"],
    },
    { company: "Baseus", domains: ["baseus.com"], electronics: ["baseus"] },
    { company: "Aukey", domains: ["aukey.com"], electronics: ["aukey"] },
    { company: "RAVPower", domains: ["ravpower.jp"], electronics: ["ravpower"] },
    { company: "Sharge", domains: ["sharge.com"], electronics: ["sharge", "shargeek"] },
    { company: "Charmast", domains: ["charmast.com"], electronics: ["charmast"] },
    {
        company: "QCY",
        domains: ["qcy.com", "qcyjapan.com"],
        electronics: [{ name: "QCY", caps: true }],
    },
    { company: "Edifier", domains: ["edifier.com"], electronics: ["edifier", "airpulse"] },
    {
        company: "SoundPEATS",
        domains: ["soundpeats.com", "isoundpeats.com"],
        electronics: ["soundpeats"],
    },
    { company: "Tronsmart", domains: ["tronsmart.com"], electronics: ["tronsmart"] },
    { company: "Haylou", domains: ["haylou.com"], electronics: ["haylou"] },
    { company: "1MORE", domains: ["1more.com"], electronics: ["1more"] },
    { company: "EarFun", domains: ["myearfun.com"], electronics: ["earfun"] },
    { company: "Oladance", electronics: ["oladance"] },
    { company: "FiiO", domains: ["fiio.com", "fiio.eu"], electronics: ["fiio", "フィーオ"] },
    {
        company: "MoonDrop",
        domains: ["moondrop.co.jp"],
        electronics: ["moondrop", "水月雨"],
    },
    { company: "Shanling", domains: ["shanling.com"], electronics: ["shanling"] },
    { company: "Fosi Audio", domains: ["fosiaudio.com"], electronics: ["fosi audio"] },
    { company: "HiBy", domains: ["hiby.com"], electronics: ["hiby"] },
    {
        company: "SIVGA",
        domains: ["sivgaaudio.com", "sendyaudio.com"],
        electronics: ["sivga", "シブガ", "sendy audio"],
    },
    { company: "HiFiMAN", domains: ["hifiman.com"], electronics: ["hifiman", "ハイファイマン"] },
    { company: "TANCHJIM", domains: ["tanchjim.com"], electronics: ["tanchjim", "タンジジム"] },
    { company: "TFZ", electronics: [{ name: "TFZ", caps: true }] },
    { company: "AFUL", domains: ["afulaudio.com"], electronics: [{ name: "AFUL", caps: true }] },
    { company: "ZiiGaat", domains: ["ziigaat.com"], electronics: ["ziigaat", "ジーガート"] },
    { company: "Softears", domains: ["softears.store"], electronics: ["softears"] },
    { company: "TRUTHEAR", domains: ["truthear.com"], electronics: ["truthear"] },
    { company: "JUZEAR", electronics: ["juzear"] },
    { company: "BQEYZ", domains: ["bqeyz.com"], electronics: ["bqeyz"] },
    {
        company: "LETSHUOER",
        domains: ["letshuoer.net"],
        electronics: ["letshuoer", "レットシュオワー"],
    },
    { company: "ddHiFi", domains: ["ddhifi.com"], electronics: ["ddhifi"] },
    { company: "BGVP", domains: ["bgvp-hifi.com"], electronics: [{ name: "BGVP", caps: true }] },
    {
        company: "SMSL",
        domains: ["smsl-audio.com"],
        electronics: [
            { name: "SMSL", caps: true },
            { name: "S\\.M\\.S\\.L", caps: true },
        ],
    },
    { company: "Questyle", domains: ["questyle.com"], electronics: ["questyle"] },
    {
        company: "TOPPING",
        domains: ["toppingaudio.com"],
        electronics: [{ name: "TOPPING", caps: true, weak: true }],
    },
    { company: "SIMGOT", domains: ["simgot.com"], electronics: ["simgot", "シムゴット"] },
    { company: "xDuoo", domains: ["xduoo.net"], electronics: ["xduoo"] },
    {
        company: "Shokz",
        domains: ["shokz.com", "shokz.com.cn"],
        electronics: ["shokz", "ショックス"],
    },
    {
        company: "Zepp Health",
        domains: ["amazfit.com", "zepp.com"],
        electronics: ["amazfit", "アマズフィット"],
    },
    { company: "Mibro", domains: ["mibrofit.com"], electronics: ["mibro", "ミブロ"] },
    {
        company: "iGPSPORT",
        domains: ["igpsport.com"],
        electronics: ["igpsport", "アイジーピースポーツ"],
    },
    { company: "RingConn", domains: ["ringconn.com", "ringconn.jp"], electronics: ["ringconn"] },
    {
        company: "RLX",
        domains: ["relxtech.com", "relxnow.com", "relxjapan.com"],
        // Also a data company in London
        electronics: [{ name: "RELX", caps: true, weak: true }],
    },
    { company: "XGIMI", domains: ["xgimi.com"], electronics: ["xgimi"] },
    { company: "Dangbei", domains: ["dangbei.com"], electronics: ["dangbei", "ダンベイ"] },

    // Cameras, drones and mobility
    {
        company: "DJI",
        domains: ["dji.com"],
        electronics: [
            { name: "DJI", caps: true },
            // Also a given name
            { name: "Osmo", caps: true, weak: true },
        ],
    },
    { company: "Insta360", domains: ["insta360.com"], electronics: ["insta360"] },
    { company: "SJCAM", domains: ["sjcam.com"], electronics: ["sjcam"] },
    { company: "REMO TECH", domains: ["obsbot.com", "obsbot.jp"], pc: ["obsbot"] },
    { company: "Kandao", domains: ["kandaovr.com"], electronics: ["kandao"] },
    { company: "Ryze Tech", domains: ["ryzerobotics.com"], electronics: ["ryze tech"] },
    { company: "QYSEA", domains: ["qysea.com"], electronics: ["qysea"] },
    { company: "HIKMICRO", domains: ["hikmicrotech.com"], electronics: ["hikmicro"] },
    { company: "MILESEEY", domains: ["mileseey.com", "mileseey.jp"], electronics: ["mileseey"] },
    {
        company: "APEXEL",
        domains: ["apexelmacrolens.com", "shopapexel.com"],
        electronics: ["apexel"],
    },
    {
        company: "Viltrox",
        domains: ["viltrox.com", "viltrox.com.cn"],
        electronics: ["viltrox", "ビルトロックス"],
    },
    { company: "TTArtisan", domains: ["ttartisan.com"], electronics: ["ttartisan", "銘匠光学"] },
    { company: "7artisans", domains: ["7artisans.com"], electronics: ["7artisans", "七工匠"] },
    {
        company: "DZO Optics",
        domains: ["dzoptics.com", "thypoch.com"],
        electronics: ["dzofilm", "thypoch", "タイポッシュ"],
    },
    { company: "AstrHori", domains: ["astrhori.com", "astrhori.cn"], electronics: ["astrhori"] },
    { company: "Brightin Star", domains: ["brightinstar.com"], electronics: ["brightin star"] },
    {
        company: "Venus Optics",
        domains: ["venuslens.net", "laowacine.com"],
        electronics: ["laowa", "ラオワ", "venus optics"],
    },
    { company: "Zhongyi Optics", domains: ["zyoptics.net"], electronics: ["mitakon", "中一光学"] },
    { company: "KIPON", domains: ["kipon.com"], electronics: [{ name: "KIPON", caps: true }] },
    { company: "Leofoto", domains: ["leofoto.cn"], electronics: ["leofoto", "レオフォト"] },
    { company: "SIRUI", domains: ["sirui.com"], electronics: ["sirui", "シルイ"] },
    { company: "Benro", domains: ["benro.com", "benro.jp"], electronics: ["benro", "ベンロ"] },
    { company: "JJC", domains: ["jjc.cc"], electronics: [{ name: "JJC", caps: true }] },
    { company: "PGYTECH", domains: ["pgytech.com"], electronics: ["pgytech"] },
    { company: "ZWO", domains: ["zwoastro.com"], electronics: [{ name: "ZWO", caps: true }] },
    {
        company: "Nanlite",
        domains: ["nanlite.com", "nanlite.jp"],
        electronics: ["nanlite", "nanguang", "ナンライト"],
    },
    { company: "Aputure", domains: ["aputure.com", "aputureus.com"], electronics: ["aputure"] },
    { company: "Jinbei", domains: ["jinbei-sh.cn"], electronics: [{ name: "JINBEI", caps: true }] },
    {
        company: "Hollyland",
        domains: ["hollyland.com"],
        electronics: ["hollyland", "ホーリーランド"],
    },
    { company: "Hohem", domains: ["hohem.com"], electronics: ["hohem", "ホーヘム"] },
    {
        company: "FeiyuTech",
        domains: ["feiyu-tech.com"],
        electronics: ["feiyutech", "フェイユーテック"],
    },
    {
        company: "Gudsen",
        domains: ["gudsen.com"],
        // Also a coffee and a given name
        electronics: [{ name: "MOZA", caps: true, weak: true }, "gudsen"],
    },
    { company: "Zhiyun", domains: ["zhiyun-tech.com"], electronics: ["zhiyun"] },
    {
        company: "Hikvision",
        domains: ["hikvision.com", "ezviz.com"],
        electronics: ["hikvision", "ezviz"],
    },
    { company: "Dahua", domains: ["imou.com"], electronics: ["dahua", "imou"] },
    { company: "Autel", electronics: [{ name: "autel", weak: true }] },
    {
        company: "Segway-Ninebot",
        domains: ["ninebot.com", "segway.com", "navimow.com"],
        electronics: ["ninebot", "navimow", { name: "segway", weak: true }],
    },
    {
        company: "Kingsmith",
        domains: ["kingsmith.com", "walkingpad.com"],
        electronics: ["kingsmith", "walkingpad"],
    },
    { company: "BYD", domains: ["byd.com"], electronics: [{ name: "BYD", caps: true }] },
    { company: "Zeekr", domains: ["zeekrlife.com", "zeekrglobal.com"], electronics: ["zeekr"] },
    { company: "Xpeng", domains: ["xpeng.com", "xiaopeng.com"], electronics: ["xpeng"] },
    {
        company: "NIO",
        domains: ["nio.com"],
        electronics: [{ name: "NIO", caps: true, weak: true }, "onvo"],
    },
    { company: "Li Auto", domains: ["lixiang.com"], electronics: ["li auto"] },
    { company: "Yadea", domains: ["yadea.com"], electronics: ["yadea"] },
    {
        company: "NIU",
        domains: ["niu.com"],
        electronics: [{ name: "NIU", caps: true, weak: true }],
    },
    {
        company: "Ulanzi",
        domains: ["ulanzi.jp", "ulanzi.de"],
        electronics: ["ulanzi", "falcam"],
    },
    { company: "Neewer", domains: ["neewer.jp"], electronics: ["neewer"] },
    { company: "SmallRig", domains: ["smallrig.com"], electronics: ["smallrig", "スモールリグ"] },
    {
        company: "Godox",
        domains: ["godox.jp", "knowled.com"],
        electronics: ["godox", "ゴドックス", "knowled"],
    },

    // Home and appliances
    { company: "TCL", domains: ["tcl.com"], electronics: [{ name: "TCL", caps: true }] },
    {
        company: "Hisense",
        domains: ["hisense.com", "hisense.co.jp"],
        electronics: ["hisense", "ハイセンス"],
    },
    {
        company: "Haier",
        domains: ["haier.com", "haier.co.jp", "aqua-has.com"],
        electronics: ["haier", "ハイアール", { name: "AQUA", caps: true, weak: true }],
    },
    { company: "Midea", electronics: ["midea", "comfee", { name: "コンフィー", weak: true }] },
    { company: "Skyworth", domains: ["skyworth.com"], electronics: ["skyworth", "スカイワース"] },
    { company: "Konka", domains: ["konka.com"], electronics: ["konka"] },
    {
        company: "ILIFE",
        domains: ["iliferobot.com"],
        electronics: [{ name: "ILIFE", caps: true, weak: true }],
    },
    { company: "Laifen", domains: ["laifen.com"], electronics: ["laifen", "ライフェン"] },
    { company: "Soocas", domains: ["soocas.com"], electronics: ["soocas", "ソーカス"] },
    {
        company: "AMIRO",
        domains: ["amiro.jp"],
        electronics: [
            { name: "AMIRO", caps: true, weak: true },
            { name: "アミロ", weak: true },
        ],
    },
    { company: "Yuwell", domains: ["yuwell.com"], electronics: ["yuwell", "ユーウェル"] },
    {
        company: "Roborock",
        domains: ["roborock.com"],
        electronics: ["roborock", "ロボロック", "qrevo"],
    },
    {
        company: "Dreame",
        domains: ["dreametech.com", "dreametech.jp", "dreame.tech"],
        // MOVA is also a dance and a theater
        electronics: ["dreame", { name: "MOVA", caps: true, weak: true }],
    },
    {
        company: "Ecovacs",
        domains: ["ecovacs.com", "tineco.com"],
        electronics: ["ecovacs", "tineco", "deebot", "winbot", "エコバックス", "ティネコ"],
    },
    { company: "Narwal", domains: ["narwal.com"], electronics: ["narwal", "ナーワル"] },
    { company: "Yeelight", domains: ["yeelight.com"], electronics: ["yeelight"] },
    { company: "Aqara", domains: ["aqara.com"], electronics: ["aqara"] },
    { company: "Tuya", domains: ["tuya.com"], electronics: [{ name: "tuya", weak: true }] },
    { company: "Govee", domains: ["govee.com", "goveelife.com"], electronics: ["govee"] },
    { company: "HOTO", electronics: [{ name: "hoto", weak: true }] },
    {
        company: "SwitchBot",
        domains: ["switch-bot.com", "switchbot.jp"],
        electronics: ["switchbot"],
    },
    { company: "Meross", domains: ["meross.com"], electronics: ["meross"] },
    { company: "Viomi", domains: ["viomi.com"], electronics: ["viomi"] },
    {
        company: "Dreo",
        domains: ["dreo.com"],
        electronics: ["dreo", { name: "ドレオ", weak: true }],
    },
    { company: "Ulike", domains: ["ulike.com"], electronics: ["ulike"] },
    {
        company: "Kumori",
        note: "Rakuten's cross-border notice names China as its location",
        electronics: [
            { name: "kumori", weak: true },
            { name: "クモリ", weak: true },
        ],
    },

    // Power stations and 3D printers
    { company: "Jackery", domains: ["jackery.com"], electronics: ["jackery"] },
    { company: "EcoFlow", domains: ["ecoflow.com"], electronics: ["ecoflow"] },
    {
        company: "Bluetti",
        domains: ["bluetti.jp", "bluettipower.com"],
        electronics: ["bluetti", "ブルーティ"],
    },
    { company: "Anycubic", domains: ["anycubic.com"], electronics: ["anycubic"] },
    {
        company: "Creality",
        domains: ["creality.com", "crealitycloud.com"],
        electronics: ["creality"],
    },
    { company: "Elegoo", domains: ["elegoo.com"], electronics: ["elegoo"] },
    { company: "Bambu Lab", domains: ["bambulab.com"], electronics: ["bambu lab"] },
    { company: "Flashforge", domains: ["flashforge.com"], electronics: ["flashforge"] },
    { company: "Snapmaker", domains: ["snapmaker.com"], electronics: ["snapmaker"] },
    { company: "Tiertime", domains: ["tiertime.com", "tiertime.net"], electronics: ["tiertime"] },
    { company: "xTool", domains: ["xtool.com"], electronics: [{ name: "xTool", caps: true }] },

    // Games
    {
        company: "HoYoverse",
        domains: ["hoyoverse.com", "hoyolab.com", "mihoyo.com"],
        studios: ["miHoYo", "HoYoverse", "Cognosphere"],
        games: [
            "hoyoverse",
            "hoyolab",
            "mihoyo",
            "genshin",
            "genshin impact",
            "honkai",
            "zenless zone zero",
            "tears of themis",
            "ミホヨ",
            "ホヨバ",
            "原神",
            "崩壊3rd",
            "未定事件簿",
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
        domains: ["hypergryph.com"],
        studios: ["Hypergryph", "Gryphline"],
        games: ["arknights", "アークナイツ"],
    },
    {
        company: "Manjuu",
        domains: ["azurlane.jp"],
        studios: ["Manjuu", "YongShi"],
        games: ["azur lane", "アズールレーン"],
    },
    { company: "Game Science", studios: ["Game Science"], games: ["black myth", "黒神話"] },
    {
        company: "Perfect World",
        domains: ["perfectworld.com", "wanmei.com", "jadedynasty.games"],
        studios: ["Perfect World", "Perfect World Games", "Hotta Studio"],
        games: ["tower of fantasy", "幻塔", "neverness to everness", "jade dynasty"],
    },
    {
        company: "Papergames",
        domains: ["infoldgames.com"],
        studios: ["Papergames", "Infold Games"],
        games: [
            "love and deepspace",
            "infinity nikki",
            "恋と深空",
            "インフィニティニキ",
            "ミラクルニキ",
            "シャイニングニキ",
            "恋とプロデューサー",
        ],
    },
    {
        company: "Sunborn",
        domains: ["sunborngame.com"],
        games: ["girls frontline", "Girls' Frontline", "ドールズフロントライン", "少女前線"],
    },
    {
        company: "Bluepoch",
        domains: ["bluepoch.com"],
        studios: ["Bluepoch"],
        games: ["Reverse: 1999", "リバース：1999", "リバース:1999"],
    },
    {
        company: "Cat Food Studio",
        domains: ["maj-soul.com"],
        games: ["mahjong soul", "mahjongsoul", "雀魂", "じゃんたま"],
    },
    {
        company: "FirstFun",
        domains: ["firstfun.com", "lastwar.com"],
        studios: ["FirstFun", "Funfly"],
        games: ["ラストウォー"],
    },
    {
        company: "Aurogon",
        domains: ["aurogon.com", "gujiangame.com"],
        games: ["ash echoes", "アッシュエコーズ", "古剑奇谭"],
    },
    {
        company: "iDreamSky",
        domains: ["idreamsky.com", "strinova.com"],
        games: ["strinova", "ストリノヴァ"],
    },
    {
        company: "Pan Studio",
        domains: ["dna-panstudio.com"],
        games: ["duet night abyss", "デュエットナイトアビス"],
    },
    {
        company: "Moonton",
        domains: ["moonton.com", "mobilelegends.com"],
        studios: ["Moonton"],
        games: ["mobile legends", "watcher of realms"],
    },
    {
        company: "Century Games",
        domains: ["centurygames.com", "whiteoutsurvival.com"],
        studios: ["Century Games"],
        games: ["whiteout survival", "kingshot", "ホワイトアウト・サバイバル", "ホワサバ"],
    },
    {
        company: "S-GAME",
        domains: ["s-game.com"],
        studios: ["S-GAME", "S-GAME Studio", "S-GAME Publishing"],
        games: ["phantom blade zero", "影之刃零"],
    },
    {
        company: "Seasun Games",
        domains: ["seasungames.com", "amazingseasun.com"],
        studios: ["Seasun Games", "Amazing Seasun Games"],
        games: ["snowbreak", "mecha break"],
    },
    {
        company: "Lilith Games",
        domains: ["lilith.com", "lilithgames.com"],
        studios: ["Lilith Games"],
        games: ["rise of kingdoms", "afk arena", "afk journey", "call of dragons"],
    },
    {
        company: "Farlight Games",
        domains: ["farlightgames.com"],
        studios: ["Farlight Games"],
        games: ["farlight 84", "dislyte"],
    },
    {
        company: "IGG",
        domains: ["igg.com", "igg.jp"],
        games: ["lords mobile", "ロードモバイル", "castle clash", "viking rise", "time princess"],
    },
    {
        company: "Yostar",
        domains: ["yo-star.com"],
        studios: ["Yostar"],
        games: ["stella sora"],
    },
    {
        company: "XD",
        domains: ["xd.com"],
        studios: ["XD"],
        games: [
            "sausage man",
            "torchlight infinite",
            "Torchlight: Infinite",
            "sword of convallaria",
            "heartopia",
        ],
    },
    { company: "Shengqu Games", studios: ["Shengqu Games", "Shanda Games"] },
    { company: "Giant Network", studios: ["Giant Network"] },
    {
        company: "37 Interactive",
        domains: ["37.com", "37games.com"],
        studios: ["37 Interactive Entertainment", "37Games"],
        games: ["Puzzles & Survival"],
    },
    {
        company: "FunPlus",
        domains: ["funplus.com"],
        studios: ["FunPlus", "FunPlus International"],
        games: [
            "state of survival",
            "king of avalon",
            "guns of glory",
            "sea of conquest",
            "dc dark legion",
        ],
    },

    // Big independent studios; one-person releases don't count
    {
        company: "Pathea Games",
        domains: ["pathea.net"],
        studios: ["Pathea Games"],
        games: ["my time at portia", "my time at sandrock"],
    },
    { company: "Coconut Island Games", studios: ["Coconut Island Games"] },
    {
        company: "Gamera Game",
        studios: ["Gamera Game"],
        games: ["dyson sphere program"],
    },
    { company: "Gamirror Games", studios: ["Gamirror Games"] },
]
