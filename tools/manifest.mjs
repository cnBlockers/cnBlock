// Prints the release manifest for chrome, edge, firefox or firefox-dev without $schema
// and keys of the other browser.
import manifest from "../src/manifest.json" with { type: "json" }

const target = process.argv[2]
delete manifest.$schema

// Edge runs on Chromium, so it takes the Chrome manifest
if (target === "chrome" || target === "edge") {
    delete manifest.browser_specific_settings
    delete manifest.background.scripts
} else {
    delete manifest.minimum_chrome_version
    delete manifest.background.service_worker
}

// cnBlock Dev is a separate unlisted add-on; a fourth version part counts minutes
if (target === "firefox-dev") {
    const base = manifest.version.split(".").slice(0, 3).join(".")
    manifest.name += " Dev"
    manifest.version = `${base}.${Math.floor(Date.now() / 60000)}`
    manifest.browser_specific_settings.gecko.id = "cblock-dev@cblock"
}

console.log(JSON.stringify(manifest, null, 2))
