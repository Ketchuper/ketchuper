# 作業指示書：山縁荘 Review Booster（`sanensou`）

作成: 2026-11-29 / 状態: 方針OK済み（ユーザー確認済。公式ロゴ使用）  
対象: `/sanensou` のみ（legacy-generator。`reviewMode` を付けない）

## 0. 絶対に守ること

1. 触るのは `sanensou` だけ。既存店（barvel-koza / barvel / cebuocto / mimosa-koza / bar-replica / kinmaq-yokodai 等）は1文字も変えない。
2. `origin/main` から切ったブランチで作業する。
3. legacy-generator のまま。`reviewMode` を付けない。
4. `placeId` は空。`googleMapsUrl` = `https://share.google/TRhm8jBJ9NjvFXlVj`（ChIJ未確認のため捏造しない。直接口コミURLも作らない）。
5. 本番 main への push はしない。PR まで。QA 合格後に報告する。

## 1. 店舗メモ

| 項目 | 内容 | 確度 |
|------|------|------|
| 正式名 | 山縁荘（San en sou） | 公式・GBP |
| storeId | `sanensou` | 確定 |
| 住所・エリア | 〒413-0101 静岡県熱海市上多賀1065-1307（熱海自然郷、海抜約500mの高台） | 公式 |
| 業態 | 貸別荘 / 貸切一軒家（GBPカテゴリは貸別荘）。一日一組。定員8名・3LDK。セルフチェックイン。 | 公式・じゃらん |
| USP | 熱海市街・海・山の景色と夜景。プライベートな岩風呂。デッキでBBQ（セット無料。炭・着火剤・食材は持参）。花火はリビング・テラス・岩風呂から見られる場合あり（海上や小さめの花火は見えない場合あり）。静か。無料Wi-Fi。駐車場あり。 | 公式 |
| Maps URL | https://share.google/TRhm8jBJ9NjvFXlVj | 依頼者共有 |
| placeId | 空 | ChIJ未確認 |
| IG | 未確認（公式フッターはプレースホルダーのみ） | — |
| トンマナ | 木・海・緑の別荘。公式CSS accent `#b35f18`、ボタン `#242424` | 公式 |
| ロゴ | 公式 `https://sanensou.com/images/sanensou-logo.gif`（黒文字「山縁荘 / San en sou」）。添付PNGを `public/sanensou-logo.png` に置く | ユーザー許諾済 |
| 提供していない | 温泉、食事、フロント接客。駅からは車約20分 | 公式・じゃらん |

## 2. MEO

**毎回入れる見出し:** 熱海の貸別荘 ／ EN: Private villa in Atami

**選択肢（最大6）**

| # | ja（キー） | en |
|---|------------|-----|
| 1 | 景色・夜景がよかった | Great views and night views |
| 2 | 貸切一軒家で気がねなく過ごせた | Had the whole house to ourselves |
| 3 | 岩風呂がプライベートでよかった | Private rock bath was relaxing |
| 4 | デッキでBBQを楽しめた | Enjoyed BBQ on the deck |
| 5 | 花火を宿から見られた | Watched fireworks from the villa |
| 6 | 山の上が静かで落ち着いていた | Quiet and calm up in the mountains |

**文中補足のみ:** Wi-Fi、セルフチェックイン、駐車場、高台。選ばれていなければ無理に入れない。

**除外:** 温泉（無い）。駅近・徒歩圏。食事付き・レストラン。フロントやスタッフの接客。料金。花火が「必ず見える」。市街地より3℃涼しい、の断定。営業時間・未確認の設備。

**AIO用の店説明一文:** 静岡県熱海市上多賀の高台にある、海と街を一望できる貸切一軒家「山縁荘」。

## 3. アンケート

- 星: 有効・既定5
- 性別: 有効（本文に男/女と書かせない）
- 来店: 旅行・観光 / 地元
- 同行者: 家族 / 友達 / 恋人 / 一人
- スタッフ名: 無効（セルフチェックイン）
- 条件付き: 花火は選択時のみ。見えない場合がある旨を断定しない（「見えた」は選択した客の体験としてだけ）
- `singlePageLayout: true`

## 4. stores.ts

- id `sanensou`, name `山縁荘`, nameEn `San en sou`
- logoPath `/sanensou-logo.png`
- googleMapsUrl 上記、placeId `""`
- theme.primaryColor `#b35f18`, secondaryColor `#242424`
- features 上記
- promptContext は確認済み事実のみ。禁止事項を短く書く

## 5. actions.ts

- `isSanensou` 分岐のみ追加
- activityType は宿泊。既存の「〜と○○に行きました」が「飲みに行きました」にならないこと。一人のときは「〜と泊まりに行きました」にしない
- keywordVariations / keywordContextsEn を日本語キーと完全一致で追加
- 業態ガード禁止語例: 温泉、飲み、飲み放題、バー、ハシゴ酒、ダーツ、カラオケ、接客、スタッフ、フロント、料理が出る、駅ちか、料金、必ず花火
- 冒頭例に他業種を混ぜない
- companionEn に足りないキーがあれば追加のみ

## 6. QA

約20件（日14・英6目安）。組み合わせを変える。合格条件 a–g（選択項目が本文に出る／禁止語0／花火は選択時のみ／業態誤認0／未確認事実0／見出し方針／文が途中切れでない）。
レポート: `docs/reports/2026-11-29-sanensou-keyword-qa.md`

## 7. 出荷

- コミット: `feat(sanensou): add Review Booster store`
- PR を出す。main へはマージしない
- 回帰: `/` と既存店1件以上でキーワードが変わっていないこと。diff が新規店＋やむを得ない共有1行に閉じていること

## 8. 範囲外

公式サイト改修、GBP操作、他店の変更、本番デプロイ
