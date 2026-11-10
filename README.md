# cBlock

[日本語](README.ja.md)

A browser extension that hides Chinese elements.

More specifically, it hides text that has kanji (`Unified_Ideograph`) outside JIS X 0208, JIS X
0212 and Shift_JIS, or Chinese-leaning words, or many rare kanji. Text with kana is kept, unless
a kana-free part of it has two such kanji. This is a guess from characters and words, so some
Japanese text, such as names with rare kanji, can be hidden by mistake.

The Options page can show Traditional Chinese and hide only Simplified. A char only one script
uses (Simplified: in GB2312 but not in Big5 or Japanese; Traditional: in common Big5 but not in
GB2312) tells them apart; text with signs of both, or none, counts as Simplified. Traditional
text from Hong Kong, Macau and some sites in China shows too.

On supported shopping sites, it also hides products from China-based brands and from sellers
whose registered address or phone number is in China or Hong Kong.

On X, it can hide posts by accounts whose location or app store, as X shows them, is China,
Hong Kong or Macau. This uses X's non-public API, so it is off by default. This goes beyond X's
official interfaces, so X may, in rare cases, restrict accounts that use it.

On Pixiv, it can hide works by artists whose profile region is China. This
uses Pixiv's non-public API, so it is off by default and may, in rare cases, get accounts
restricted.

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
