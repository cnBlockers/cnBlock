#!/usr/bin/env bash
#
# Builds release copies of src in dist/ and sends them to the stores.
#
# Usage: release.sh build | chrome | edge | firefox | firefox-dev
#   build          makes dist/chrome, dist/edge and dist/firefox, with a zip each
#   chrome         sends the Chrome zip to the Chrome Web Store for review
#   edge           sends the Edge zip to Edge Add-ons for review
#   firefox        sends the Firefox zip to AMO for review
#   firefox-dev    signs cnBlock Dev (an unlisted add-on) into a xpi in dist
#
# Manifests come from tools/manifest.mjs.
# Secrets come from the macOS Keychain; missing ones are asked and saved:
#   cws_id, cws_secret, cws_refresh (OAuth client and refresh token)
#   cws_publisher, cws_item
#     https://developer.chrome.com/docs/webstore/using-api
#   edge_product, edge_client, edge_key (product ID, API client ID and key)
#     https://learn.microsoft.com/microsoft-edge/extensions/update/api/using-addons-api
#   amo_api_key (JWT issuer), amo_secret (JWT secret)
#     https://addons.mozilla.org/developers/addon/api/key/
#
set -euo pipefail
cd "$(dirname "$0")/.."

# Prints field $1 of the JSON on stdin
function json() {
    node -p "JSON.parse(require('fs').readFileSync(0, 'utf8')).$1"
}

# Prints Keychain secret $1; a missing one is typed once (hidden) and saved
function secret() {
    security find-generic-password -w -a cnblock -s "$1" 2> /dev/null && return
    read -rsp "Missing $1, type it: " value
    echo >&2
    # Sent on stdin, so the value never shows in the process list
    printf 'add-generic-password -a cnblock -s %s -w "%s"\n' "$1" "$value" | security -i
    echo "$value"
}

# Copies src to dist/$1 with target $1's release manifest, zips it and sets VERSION
function build() {
    local dir=dist/$1
    rm -rf "$dir"
    mkdir -p "$dir"
    cp -R src/. "$dir"
    node tools/manifest.mjs "$1" > "$dir/manifest.json"
    VERSION=$(json version < "$dir/manifest.json")
    local zip=dist/cnblock-$1-$VERSION.zip
    rm -f "$zip"
    (cd "$dir" && zip -qr "../../$zip" . -x '*.DS_Store')
    echo "Built $zip"
}

# Waits for Enter before sending to $1; Ctrl+C quits
function confirm() {
    read -rp "Send cnBlock $VERSION to $1? Press Enter: "
}

# Uploads the Chrome zip to the Chrome Web Store and submits it for review
function chrome() {
    confirm "the Chrome Web Store for review"
    local token api item auth state
    token=$(
        curl -sS --fail-with-body https://oauth2.googleapis.com/token \
            -d client_id="$(secret cws_id)" -d client_secret="$(secret cws_secret)" \
            -d refresh_token="$(secret cws_refresh)" -d grant_type=refresh_token |
            json access_token
    )
    api=https://chromewebstore.googleapis.com
    item=publishers/$(secret cws_publisher)/items/$(secret cws_item)
    auth="Authorization: Bearer $token"

    state=$(
        curl -sS --fail-with-body -X POST -H "$auth" -H "Content-Type: application/zip" \
            --data-binary @"dist/cnblock-chrome-$VERSION.zip" \
            "$api/upload/v2/$item:upload" |
            json uploadState
    )
    echo "Upload: $state"
    # The docs name both IN_PROGRESS and UPLOAD_IN_PROGRESS
    while [[ $state == *IN_PROGRESS* ]]; do
        sleep 5
        state=$(
            curl -sS --fail-with-body -H "$auth" "$api/v2/$item:fetchStatus" |
                json lastAsyncUploadState
        )
        echo "Upload: $state"
    done
    [[ $state == SUCCEEDED ]]

    curl -sS --fail-with-body -X POST -H "$auth" "$api/v2/$item:publish"
    echo
}

# Waits for the Edge operation at path $1 to end and fails unless it succeeded
function edge_wait() {
    local body state=InProgress
    while [[ $state == InProgress ]]; do
        sleep 5
        body=$(curl -sS --fail-with-body "${auth[@]}" "$api/$1")
        state=$(json status <<< "$body")
        echo "Edge: $state"
    done
    [[ $state == Succeeded ]] || {
        echo "$body" >&2
        return 1
    }
}

# Uploads the Edge zip to Edge Add-ons and submits it for review
function edge() {
    confirm "Edge Add-ons for review"
    # Seen by edge_wait too, as bash locals reach called functions
    local api auth op
    api=https://api.addons.microsoftedge.microsoft.com/v1/products/$(secret edge_product)
    auth=(-H "Authorization: ApiKey $(secret edge_key)" -H "X-ClientID: $(secret edge_client)")

    # The body goes to stderr so errors show; the Location header holds the operation ID
    op=$(
        curl -sS --fail-with-body "${auth[@]}" -H "Content-Type: application/zip" \
            --data-binary @"dist/cnblock-edge-$VERSION.zip" \
            -o /dev/stderr -w '%header{location}' "$api/submissions/draft/package"
    )
    edge_wait "submissions/draft/package/operations/$op"

    op=$(
        curl -sS --fail-with-body "${auth[@]}" -H "Content-Type: application/json" \
            -d "{\"notes\": \"cnBlock $VERSION\"}" \
            -o /dev/stderr -w '%header{location}' "$api/submissions"
    )
    edge_wait "submissions/operations/$op"
}

# Signs dist/$1 on AMO in channel $2, with any web-ext sign options after it
function sign() {
    local dir=dist/$1
    shift
    WEB_EXT_API_KEY=$(secret amo_api_key) WEB_EXT_API_SECRET=$(secret amo_secret) \
        pnpm exec web-ext sign -s "$dir" -a dist --channel "$@"
}

# Uploads the Firefox zip to AMO and submits it for review
function firefox() {
    confirm "AMO for review"
    sign firefox listed --approval-timeout 0
}

# Signs the unlisted add-on cnBlock Dev on AMO and saves its xpi in dist
function firefox-dev() {
    confirm "AMO to sign as the unlisted cnBlock Dev"
    sign firefox-dev unlisted
}

# Main
case ${1-} in
    build)
        build chrome && build edge && build firefox
        ;;
    chrome | edge | firefox | firefox-dev)
        build "$1" && $1
        ;;
    *)
        # The file header comment, without its # marks
        sed -n '3,/^[^#]/{/^#/s/^# \{0,1\}//p;}' "tools/$(basename "$0")" >&2
        exit 1
        ;;
esac
