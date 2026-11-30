# cBlock

English | [日本語](README.ja.md)

cBlock is a browser extension that hides Chinese content on any website.<br> For how to use and set
it up, see the [docs](https://cblockdesu.github.io/).

## Install

| Browser     | URL                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------- |
| **Chrome**  | [Chrome Web Store](https://chromewebstore.google.com/detail/oondbgdckgnijklignemhffjlkioodgp)      |
| **Edge**    | [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/cfjhbdjkjeapgmhgaljakgeppkhfhlaa) |
| **Firefox** | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/cblock/)                                |

## Permissions

| Permission                  | Use                                                         |
| --------------------------- | ----------------------------------------------------------- |
| `storage`                   | Stores cBlock’s settings and the results of website lookups |
| `activeTab`                 | Lets the popup find the current tab and its website         |
| `declarativeNetRequest`     | Blocks access to China-linked websites                      |
| `http://*/*`, `https://*/*` | Finds and hides Chinese content on all websites             |

## Development

```sh
pnpm install
pnpm run # List all scripts
```

## License

Copyright (c) 2026 The cBlock Authors. All rights reserved.
