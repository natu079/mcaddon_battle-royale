# battle-royale

Minecraft 統合版（Bedrock Edition）のアドオンです。
`mc-addons/starter` から生成しました。

## ビルド

```sh
npm install
npm run build
```

`dist/` に `.mcaddon` / `.mcpack` ができます。

## BDS で確認

```sh
cd ..
./stop-bds.sh      # 別のアドオンが動いている場合
./start-bds.sh battle-royale
```

## 構成

- `src/` — スクリプト
- `packs/BP/` — ビヘイビアパック
- `packs/RP/` — リソースパック
- `build.mjs` — ビルド / manifest 更新 / パッケージング

カスタムコマンド: `/battle_royale:hello`
