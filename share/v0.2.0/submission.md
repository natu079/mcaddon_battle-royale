# Battle Royale v0.2.0 (Prototype) 公開手順

## 公開状況

- GitHub Releases: **公開済み（Pre-release）** — https://github.com/natu079/mcaddon_battle-royale/releases/tag/v0.2.0
- GitHub リポジトリ: **公開** — https://github.com/natu079/mcaddon_battle-royale
- CurseForge: **審査中** — 管理画面 https://authors.curseforge.com/#/projects/1888521
  - 公開 URL（承認後）: https://www.curseforge.com/minecraft-bedrock/addons/battle-royale
  - ファイル: `Battle Royale Creation Kit v0.2.0 (Prototype)`（Beta / 26.70 / Processing）
  - ライセンス: MIT / Allow distribution to 3rd party
  - 画像は新ロゴ・新ギャラリーに差し替え済み
- MCPEDL: CurseForge 承認後に同期予定 — https://mcpedl.com/battle-royale/
- クラフターズコロニー: **公開済み** — https://minecraft-mcworld.com/283628/ （新ロゴ・新ファイル v0.2.0 に更新済み）
- AORIN: **公開済み** — https://aorin.net/v/v0-Battle-Royale-80Yf/ （新ロゴ・新ファイル v0.2.0）

## 用意するファイル

| 用途 | ファイル |
| --- | --- |
| プロジェクト画像（アバター） | `pack_icon_512.png`（PROTOTYPE v0.2.0 バッジ付き） |
| MCPEDL サムネイル 720×340 | `mcpedl_thumbnail_720x340.png` |
| アドオンファイル | `battle-royale_v0.2.0.mcaddon` |
| BP / RP 単体 | `battle-royale_v0.2.0_BP.mcpack` / `battle-royale_v0.2.0_RP.mcpack` |
| 機能紹介画像 4枚 | `screenshots/01〜04` |
| 説明文 | `description-ja.txt` / `description-en.txt` |
| ライセンス | MIT（ルートの `LICENSE`） |

## 試作版としての表記ルール

- タイトルに **（試作版 v0.2.0）** / **(Prototype v0.2.0)** を入れる
- 短い説明・説明文の冒頭にも試作版であることを明記
- CurseForge の Release type は **Beta**
- GitHub Releases は **Pre-release** に設定
- パック名は `Battle Royale BP (Prototype)` / `Battle Royale RP (Prototype)`
- ファイルのバージョンは v0.2.0 のまま（0.2.0 は試験公開版）

## プロジェクト設定（CurseForge）

| 項目 | 値 |
| --- | --- |
| Project name | `Battle Royale Creation Kit (Prototype)` または `Battle Royale` |
| Slug | `battle-royale` |
| Summary | 下の短い説明 |
| Game | `Minecraft Bedrock` |
| Project class | `Addons` |
| Categories | `Utility`（必要なら `Gameplay`） |
| License | `MIT` |
| Project Distribution | **allow 3rd party distribution を有効** |
| Version | `0.2.0` |
| Release type | `Beta` |

### 短い説明（英語）

```
A creation-support add-on that lets you build a Battle Royale in your own world. Place a Base Block and Spawn Block, then run a command to start a full match with transport drop, shrinking safe zone, kill feed, and spectator mode. Prototype v0.2.0.
```

### 短い説明（日本語）

```
ベースブロックとスポーンブロックを置くだけで、縮小安全地帯・輸送機降下・キルログ・スペクター観戦を備えたバトロワを自分のワールドに構築できる作成支援アドオン（試作版 v0.2.0）。
```

## ファイル情報（CurseForge アップロード）

| 項目 | 値 |
| --- | --- |
| Display name | `Battle Royale Creation Kit v0.2.0 (Prototype)` |
| File name | `battle-royale_v0.2.0.mcaddon` |
| Release type | `Beta` |
| Game version | `1.26.70` 以降 |
| Changelog | `First public prototype release. Base & Spawn blocks, transport drop, parachute, shrinking safe zone (100% -> 1 block), kill feed, HUD, spectator mode, and creation commands.` |

## 説明文

`description-en.txt` / `description-ja.txt` を使用してください。HTML 形式が必要な場合は、見出し・箇条書きをそのまま HTML に変換して貼り付けます。

## スクリーンショット（この順で並べる）

1. `01-overview.jpg` — アドオン概要（作成支援・主な機能）
2. `02-blocks.jpg` — ベースブロックとスポーンブロック（レシピ・用途）
3. `03-zone-stages.jpg` — 安全地帯の縮小段階
4. `04-commands.jpg` — コマンド一覧とHUD例

MCPEDL 同期用に、ギャラリー内の1枚（`mcpedl_thumbnail_720x340.png`）は画像タイトルを **`MCPEDL`** にしてください（最初の20枚以内）。

## アップロード後の確認

- CurseForge でファイル承認後、MCPEDL の `https://mcpedl.com/battle-royale/` が同期されるか確認
- クラフターズコロニー / AORIN の公開 URL を `site.json` に反映
- 公式サイトを `./update-site.sh battle-royale` で更新
