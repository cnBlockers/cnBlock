# cBlock

[English](README.md) | 日本語

cBlockはあらゆるWebサイトで中国語・中国系のコンテンツを非表示にするブラウザ拡張機能です。<br>
使い方と設定は[ドキュメント](https://cblockdesu.github.io/)をご覧ください。

## インストール

| ブラウザ    | URL                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------- |
| **Chrome**  | [Chrome Web Store](https://chromewebstore.google.com/detail/oondbgdckgnijklignemhffjlkioodgp)      |
| **Edge**    | [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/cfjhbdjkjeapgmhgaljakgeppkhfhlaa) |
| **Firefox** | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/cblock/)                                |

## 必要な権限

| 権限                        | 用途                                                                  |
| --------------------------- | --------------------------------------------------------------------- |
| `storage`                   | cBlockの設定とWebサイトへの問い合わせの結果を保存します               |
| `activeTab`                 | ポップアップが現在のタブとそのWebサイトを調べられるようにします       |
| `declarativeNetRequest`     | 中国系Webサイトへのアクセスをブロックします                           |
| `http://*/*`、`https://*/*` | すべてのWebサイトで中国語・中国系のコンテンツを見つけて非表示にします |

## 開発

```sh
pnpm install
pnpm run # スクリプト一覧
```

## ライセンス

Copyright (c) 2026 The cBlock Authors. All rights reserved.
