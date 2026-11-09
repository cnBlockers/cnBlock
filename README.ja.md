# cBlock

[English](README.md)

中国語の要素を非表示にするブラウザ拡張機能です。

具体的には、JIS X 0208・JIS X 0212・Shift_JIS にない漢字（`Unified_Ideograph`）を含むテキスト、
中国語寄りの単語、または珍しい漢字を多く含むテキストを非表示にします。仮名を含むテキストは
表示したままですが、仮名を含まない部分に該当する漢字が2字あれば非表示にします。文字と単語から
推測する方式のため、珍しい漢字を使った人名など、日本語のテキストが誤って非表示になることがあります。

対応する通販サイトでは、中国に拠点を置くブランドの商品や、登録住所または電話番号が中国・香港の出品者
の商品も非表示にします。

中国に関わるサイト（`.cn` のすべてのホストと約100の指定サイト）のページの読み込みを
ブロックし、それらへのリンクも非表示にします。

## 権限

- `storage`: サイトごとのオン/オフと表示モード、設定ページの設定を保存します。
- `activeTab`: ポップアップが現在のタブとそのサイトを調べられるようにします。
- `contextMenus`: ツールバーアイコンのメニュー「Highlight Blocked」「Show Badge Count」に使います。
- `declarativeNetRequest`: 指定されたサイトへのアクセスをブロックします。
- `clipboardWrite`（開発時のみ）: デバッグ用の「Copy Unblocked Text」に使います。

## 開発

```sh
pnpm install
pnpm run # スクリプト一覧
```

## ライセンス

Copyright (c) 2026 The cBlock Authors. All rights reserved.
