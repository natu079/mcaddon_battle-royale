# Battle Royale v0.2.0 (Prototype) 共有用キット

Minecraft のアドオン共有サイトにアップロードするための一式です。

**本バージョンは試作版（Prototype / Beta）です。** 仕様やバランスは今後のアップデートで変更される場合があります。

## ファイル

- `battle-royale_v0.2.0.mcaddon` — これをアップロードするのが基本
- `battle-royale_v0.2.0_BP.mcpack` — BP 単体
- `battle-royale_v0.2.0_RP.mcpack` — RP 単体
- `pack_icon_512.png` — プロジェクト画像用（PROTOTYPE v0.2.0 バッジ付き）
- `mcpedl_thumbnail_720x340.png` — MCPEDL 同期用サムネイル（画像タイトルを `MCPEDL` にする）
- `description-ja.txt` / `description-en.txt` — 説明文
- `submission.md` — 各サイトの投稿手順とコピペ用テキスト
- `screenshots/` — 英語圏向けの機能紹介画像4枚（CurseForge / MCPEDL / GitHub 用）
- `screenshots-ja/` — 日本語向けの機能紹介画像4枚＋サムネイル（クラフターズコロニー / AORIN 用）

## バージョン

- 試作版: **v0.2.0 (Prototype)**
- GitHub Releases / CurseForge / MCPEDL / クラフターズコロニー / AORIN の表記は「Prototype v0.2.0」または「試作版 v0.2.0」で統一
- パック名にも `(Prototype)` を明記: `Battle Royale BP (Prototype)` / `Battle Royale RP (Prototype)`

## 画像

1. `01-overview.jpg` — アドオン概要（作成支援・主な機能）
2. `02-blocks.jpg` — ベースブロックとスポーンブロック（レシピ・用途）
3. `03-zone-stages.jpg` — 安全地帯の縮小段階（100% → 50% → 25% → 10% → 5% → 1ブロック）
4. `04-commands.jpg` — コマンド一覧とHUD例

## おすすめの公開先

1. **CurseForge** — Minecraft Bedrock / Addons。MCPEDL は CurseForge から同期されるため、まず CurseForge でプロジェクトを作成します。Release type は **Beta**
2. **MCPEDL** — CurseForge 側で 3rd party distribution を許可し、サムネイルの画像タイトルを `MCPEDL` にすると同期対象になります
3. **GitHub Releases** — `mcaddon_battle-royale` の v0.2.0 に `.mcaddon` / `.mcpack` を添付（Pre-release）
4. **クラフターズコロニー / AORIN** — 日本語向け共有サイト（タイトルに「試作版」を明記）
5. **公式サイト** — `site.json` を更新して `./update-site.sh battle-royale`

## プロジェクト情報

### タイトル

- 日本語: `Battle Royale — バトロワ作成支援アドオン（試作版 v0.2.0）`
- English: `Battle Royale — Battle Royale Creation Kit (Prototype v0.2.0)`

### 短い説明

- 日本語: `ベースブロックとスポーンブロックを置くだけで、縮小安全地帯・輸送機降下・キルログ・スペクター観戦を備えたバトロワを自分のワールドに構築できる作成支援アドオン（試作版）。`
- English: `A creation-support add-on that lets you build a Battle Royale in your own world. Place a Base Block and Spawn Block, then run a command to start a full match with transport drop, shrinking safe zone, kill feed, and spectator mode.`

### カテゴリ

- CurseForge: Minecraft Bedrock / Addons / Utility（必要なら Gameplay も）
- MCPEDL: Addons / Utility

## ライセンス

MIT（ルートの `LICENSE`）。CurseForge の Project Distribution は **allow 3rd party distribution を有効**にしてください。
