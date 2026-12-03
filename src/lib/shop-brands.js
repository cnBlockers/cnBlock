// Brands met in shop listings only, such as Amazon's. They come and go, so they live apart from
// companies.js and each has a day it was last seen; the ones not seen for 90 days are dropped.
// Only product titles and brand filters are checked against them, never page text.

/**
 * A brand with its spellings, why it is listed, the shops where its name shows up and the day it
 * was last seen there.
 *
 * @typedef {{
 *     brand: string
 *     names: Spelling[]
 *     note: string
 *     seenOn: string[]
 *     lastSeen: string
 * }} ShopBrand
 */

/** @type {ShopBrand[]} */
const SHOP_BRANDS = [
    {
        brand: "ALLDOCUBE",
        names: ["alldocube"],
        note: "Shenzhen Alldocube Science and Technology (Alibaba, Global Sources); its Rakuten shop is in China",
        seenOn: ["askul.co.jp", "search.rakuten.co.jp", "kakaku.com"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Aoviho",
        names: ["aoviho", "アオビホ"],
        note: "US trademark owner Changsha Hongjiu Chuangyi E-Commerce, also the Amazon.co.jp seller",
        seenOn: ["kakaku.com", "search.rakuten.co.jp", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "CACENCAN",
        names: ["cacencan"],
        note: "US trademark applicant an individual in Fuqing, Fujian; its Amazon listings give a Shenzhen address; Amazon.co.jp seller in Shenzhen",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "amazon.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "CANSHN",
        names: ["canshn"],
        note: "US trademark owner Shenzhen Xinxinzhihuo Trading; Amazon.co.jp seller in Shenzhen",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "amazon.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "ESR",
        names: ["esr"],
        note: "Electronic Silk Road (Shenzhen) Tech, founded 2009 (LinkedIn, Mistergadget); Amazon.co.jp seller in Shenzhen",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "askul.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "EVICIV",
        names: ["eviciv"],
        note: "US and EU trademark owner Shenzhen Dushang Technology; Amazon.co.jp seller a Hong Kong front",
        seenOn: ["kakaku.com", "shopping.yahoo.co.jp", "qoo10.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "FIFINE",
        names: ["fifine"],
        note: "US trademark owner Shenzhen Xunweijia Technology Development; Amazon.co.jp seller a Hong Kong front",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "FULNG",
        names: ["fulng"],
        note: "US applicant Zhongmao Cross-border (Liaoning) Technology, Shenyang; Amazon.co.jp seller also in Shenyang; its Japanese listing says China",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "qoo10.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Gaahleri",
        names: ["gaahleri"],
        note: "Its own company, Gaahleri Import & Export Suzhou, is the Amazon.co.jp seller",
        seenOn: ["amazon.co.jp", "search.rakuten.co.jp", "kakaku.com"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "GUITTO",
        names: ["guitto"],
        note: "Guitar accessory brand of JOYO Technology, Shenzhen (Canadian trademark, press release); Amazon.co.jp seller in Shenzhen",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "HAGOOGI",
        names: ["hagoogi", "ハゴオギ"],
        note: "US and EU trademark owner Shenzhen Huagaozhi Technology; Amazon.co.jp seller in Wuhan",
        seenOn: ["amazon.co.jp", "qoo10.jp", "kakaku.com"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Hansleep",
        names: ["hansleep"],
        note: "US and EU trademark owner Shanghai Hanhan Network Technology, also the Amazon.co.jp seller",
        seenOn: ["kakaku.com", "search.rakuten.co.jp", "qoo10.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "JSAUX",
        names: ["jsaux"],
        note: "US trademark owner Shenzhenshi Wu Yi Shi Technology, also the Amazon.co.jp seller (Facebook page: 深圳市无意识科技)",
        seenOn: ["kakaku.com", "search.rakuten.co.jp", "qoo10.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "LANMU",
        names: ["lanmu"],
        note: "US trademark owner Guangzhou Lanmu Trade; Amazon.co.jp seller in Guangzhou",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Miracase",
        names: ["miracase"],
        note: "Shenzhen Suren Cross-border E-commerce (UK and Australian trademark; its about page says Shenzhen, 2005), also the Amazon.co.jp seller",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Mlikero",
        names: ["mlikero"],
        note: "US trademark owner an individual in Hunan; its about page names a Hong Kong company; Amazon.co.jp seller in Shenzhen",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "MSHOMELY",
        names: ["mshomely"],
        note: "US trademark owner Taizhou Muming Household Products; Amazon.co.jp seller in Taizhou",
        seenOn: ["kakaku.com", "amazon.co.jp", "search.rakuten.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "stedi",
        names: ["stedi"],
        note: "US and UK trademark owner Shenzhen Stellite Technology, also the Amazon.co.jp seller",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Svoko",
        names: ["svoko"],
        note: "US trademark owner an individual in Hunan, EU applicant Shenzhen Zhongyuan Technology; Amazon.co.jp seller in China",
        seenOn: ["kakaku.com", "search.rakuten.co.jp", "amazon.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "SYNCWIRE",
        names: ["syncwire"],
        note: "Shenzhen Leaderment Technology (Alibaba company profile); Amazon.co.jp seller in Shenzhen",
        seenOn: ["kakaku.com", "search.rakuten.co.jp", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "Tecnock",
        names: ["tecnock"],
        note: "US trademark owner Xiamen Shake Technology; Amazon.co.jp seller in Xiamen",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "TESSAN",
        names: ["tessan", "テッサン"],
        note: "Zhuhai Tessan Power Technology (US trademark, FCC filing); Amazon.co.jp seller in Zhuhai",
        seenOn: ["qoo10.jp", "kakaku.com", "search.rakuten.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "WOLFBOX",
        names: ["wolfbox"],
        note: "US and EU trademark owner Huzhou Dingchen Trading; Newegg says Hangzhou head office; Amazon.co.jp seller in Huzhou",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "YiLaie",
        names: ["yilaie"],
        note: "US trademark owner Shenzhen E-Lover Technology, also the Amazon.co.jp seller",
        seenOn: ["search.rakuten.co.jp", "kakaku.com", "shopping.yahoo.co.jp"],
        lastSeen: "2026-12-03",
    },
    {
        brand: "ZealSound",
        names: ["zealsound"],
        note: "US trademark owner Shenzhen Junruicheng Electronics; Amazon.co.jp seller in Shenzhen",
        seenOn: ["kakaku.com", "search.rakuten.co.jp", "amazon.co.jp"],
        lastSeen: "2026-12-03",
    },
]
