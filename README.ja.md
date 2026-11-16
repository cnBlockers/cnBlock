# cBlock

[English](README.md) | 日本語

cBlockはあらゆるサイトで中国に関する要素を非表示にするブラウザ拡張機能です。<br>
使い方と設定は[ドキュメント](https://cbauth.github.io/)をご覧ください。

## インストール

| ブラウザ    | URL                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------- |
| **Chrome**  | [Chrome Web Store](https://chromewebstore.google.com/detail/oondbgdckgnijklignemhffjlkioodgp) |
| **Firefox** | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/cblock/)                           |

## 必要な権限

| 権限                        | 用途                                                         |
| --------------------------- | ------------------------------------------------------------ |
| `storage`                   | cBlockの設定とサイトへの問い合わせの結果を保存します         |
| `activeTab`                 | ポップアップが現在のタブとそのサイトを調べられるようにします |
| `declarativeNetRequest`     | 中国系サイトへのアクセスをブロックします                     |
| `http://*/*`、`https://*/*` | すべてのサイトで中国に関する要素を見つけて非表示にします     |

## 開発

```sh
pnpm install
pnpm run # スクリプト一覧
```

## ライセンス

Copyright (c) 2026 The cBlock Authors. All rights reserved.
