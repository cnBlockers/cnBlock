// Game studios and publishers based in China, for any game store to match by name.
// This lists where a company is based, not who owns it: stakes in Western studios don't count.

// Names as stores spell them, in any case; legal endings like Ltd are ignored.
// Major studios, publishers and their overseas publishing arms.
const MAJOR_STUDIOS = [
    "Tencent",
    "Tencent Games",
    "Level Infinite",
    "TiMi Studio Group",
    "LightSpeed Studios",
    "miHoYo",
    "HoYoverse",
    "Cognosphere",
    "Hypergryph",
    "Gryphline",
    "Kuro Games",
    "Perfect World",
    "Perfect World Games",
    "Hotta Studio",
    "NetEase",
    "NetEase Games",
    "Game Science",
    "Seasun Games",
    "Amazing Seasun Games",
    "S-GAME",
    "S-GAME Studio",
    "S-GAME Publishing",
    "Lilith Games",
    "Farlight Games",
    "Yostar",
    "XD",
    "Shengqu Games",
    "Shanda Games",
    "Moonton",
    "Giant Network",
    "Papergames",
    "Infold Games",
    "Nuverse",
    "37 Interactive Entertainment",
    "37Games",
    "FunPlus",
    "FunPlus International",
]

// Big independent studios and indie publishers; one-person releases don't count.
const INDIE_STUDIOS = ["Pathea Games", "Coconut Island Games", "Gamera Game", "Gamirror Games"]

/**
 * A name in a comparable form: lowercase words with no punctuation or legal ending.
 * @param {string} name
 */
function studioKey(name) {
    return name
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .replace(/\b(?:pte|ltd|co|inc|llc|limited|ag)\b/g, "")
        .replace(/\s+/g, " ")
        .trim()
}

const STUDIO_KEYS = new Set([...MAJOR_STUDIOS, ...INDIE_STUDIOS].map(studioKey))

/**
 * Whether any developer or publisher name is a China-based studio.
 * @param {string[]} names
 */
function isStudio(names) {
    return names.some((n) => STUDIO_KEYS.has(studioKey(n)))
}
