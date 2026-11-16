# cBlock

English | [日本語](README.ja.md)

cBlock is a browser extension that hides China-related elements on any site.<br>
For how to use and set it up, see the [docs](https://cbauth.github.io/).

## Install

| Browser     | URL                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------- |
| **Chrome**  | [Chrome Web Store](https://chromewebstore.google.com/detail/oondbgdckgnijklignemhffjlkioodgp) |
| **Firefox** | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/cblock/)                           |

## Permissions

| Permission                  | Use                                                      |
| --------------------------- | -------------------------------------------------------- |
| `storage`                   | Stores cBlock's settings and the results of site lookups |
| `activeTab`                 | Lets the popup find the current tab and its site         |
| `declarativeNetRequest`     | Blocks access to China-linked sites                      |
| `http://*/*`, `https://*/*` | Finds and hides China-related elements on every site     |

## Development

```sh
pnpm install
pnpm run # List all scripts
```

## License

Copyright (c) 2026 The cBlock Authors. All rights reserved.
