# cBlock

[日本語](README.ja.md)

A browser extension that hides Chinese elements.

More specifically, it hides text that has kanji (`Unified_Ideograph`) outside JIS X 0208, JIS X
0212 and Shift_JIS, or Chinese-leaning words, or many rare kanji. Text with kana is kept, unless
a kana-free part of it has two such kanji. This is a guess from characters and words, so some
Japanese text, such as names with rare kanji, can be hidden by mistake.

On supported shopping sites, it also hides products from China-based brands and from sellers
whose registered address or phone number is in China or Hong Kong.

It also blocks pages of China-linked sites (every `.cn` host and about 100 named sites) and
hides links to them.

## Permissions

- `storage`: store the settings: the per-site switch and mode, and the Options page.
- `activeTab`: let the popup find the current tab and its site.
- `contextMenus`: the toolbar icon's menu items "Highlight Blocked" and "Show Badge Count".
- `declarativeNetRequest`: block access to listed sites.
- `clipboardWrite` (dev runs only): "Copy Unblocked Text" for debugging.

## Development

```sh
pnpm install
pnpm run # List all scripts
```

## License

Copyright (c) 2026 The cBlock Authors. All rights reserved.
