# sanensou keyword QA

Date: 2026-11-29
Result: **生成QAは未実施**（この環境に `OPENAI_API_KEY` が無い。口コミ本文は生成していない）

対象は `/sanensou` のみ。legacy-generator。`reviewMode` なし。本番には出していない。
アンケート改訂: 来店タイプは無効（生成には `""`。山縁荘は旅行・観光固定）。同行は家族 / 友達 / 恋人 / 夫婦。キーワードは7（岩風呂がよかった、朝日が見えた）。

## 生成QA（約20件）

日14・英6の組み合わせは `scripts/qa-sanensou-keywords.mjs` の `CASES` に定義済み。APIキーが無いため、合否は付けていない。

| # | 基準 | 結果 |
|---|------|------|
| a | 選択項目が本文に出る | NOT RUN |
| b | 禁止語 0 | NOT RUN |
| c | 花火は選択時のみ | NOT RUN |
| d | 業態誤認 0 | NOT RUN |
| e | 未確認事実 0 | NOT RUN |
| f | 見出し（熱海の貸別荘 / Private villa in Atami） | NOT RUN |
| g | 文が途中切れでない | NOT RUN |

再実行: `node --env-file=.env.local scripts/qa-sanensou-keywords.mjs`

## 静的チェック（生成ではない）

PASS: 日本語キーが UI / keywordVariations / keywordContextsEn で一致。placeId は空。googleMapsUrl は共有URL。reviewMode なし。activityType は宿泊。見出し文言あり。

## 判定関数の自己テスト（手書き短文。生成結果ではない）

PASS: 見出し、花火の未選択、一人と泊まり、夫婦と、夫婦で、朝日の未選択、英語見出し（大文字小文字を問わない。無い場合は不合格）を判定できた。生成結果ではない。

## 既存店の diff

actions.ts / stores.ts の削除行: 95
要確認: -  storeId: string = "barvel-koza" // 店舗ID（デフォルトはBARVEL）
