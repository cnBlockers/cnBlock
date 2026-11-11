// Prints the release manifest for chrome, firefox or firefox-dev: no $schema, no
// clipboardWrite (the debug-only copy menu item) and no keys of the other browser.
import manifest from "../src/manifest.json" with { type: "json" }

const target = process.argv[2]
delete manifest.$schema
manifest.permissions = manifest.permissions.filter((p) => p !== "clipboardWrite")

if (target === "chrome") {
    delete manifest.browser_specific_settings
    delete manifest.background.scripts
} else {
    delete manifest.background.service_worker
}

// cBlock Dev is a separate unlisted add-on; a fourth version part counts minutes
if (target === "firefox-dev") {
    const base = manifest.version.split(".").slice(0, 3).join(".")
    manifest.name += " Dev"
    manifest.version = `${base}.${Math.floor(Date.now() / 60000)}`
    manifest.browser_specific_settings.gecko.id = "cblock-dev@cblock"
}

console.log(JSON.stringify(manifest, null, 2))
