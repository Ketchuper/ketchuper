/**
 * sanensou keyword QA — 20 samples (ja 14 / en 6).
 * Usage: node --env-file=.env.local scripts/qa-sanensou-keywords.mjs
 *
 * OPENAI_API_KEY が無いときは生成せず、静的チェックと「未実施」のレポートだけ書く。
 */
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from "fs";
import { execSync } from "child_process";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const KEYWORDS = [
  "景色・夜景がよかった",
  "貸切一軒家で気がねなく過ごせた",
  "岩風呂がよかった",
  "デッキでBBQを楽しめた",
  "花火を宿から見られた",
  "山の上が静かで落ち着いていた",
  "朝日が見えた",
];
const COMPANIONS = ["家族", "友達", "恋人", "夫婦"];

const CASES = [
  { language: "ja", keywords: [KEYWORDS[0]], companion: COMPANIONS[0], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[1]], companion: COMPANIONS[1], gender: "男性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[2]], companion: COMPANIONS[2], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[3]], companion: COMPANIONS[3], gender: "男性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[4]], companion: COMPANIONS[0], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[5]], companion: COMPANIONS[1], gender: "男性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[6]], companion: COMPANIONS[3], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[0], KEYWORDS[1]], companion: COMPANIONS[2], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[2], KEYWORDS[5]], companion: COMPANIONS[0], gender: "男性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[3], KEYWORDS[0]], companion: COMPANIONS[3], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[4], KEYWORDS[0], KEYWORDS[1]], companion: COMPANIONS[1], gender: "男性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[5], KEYWORDS[1]], companion: COMPANIONS[2], gender: "女性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[6], KEYWORDS[2]], companion: COMPANIONS[3], gender: "男性", visitType: "" },
  { language: "ja", keywords: [KEYWORDS[0], KEYWORDS[1], KEYWORDS[2], KEYWORDS[3], KEYWORDS[5]], companion: COMPANIONS[0], gender: "男性", visitType: "" },
  { language: "en", keywords: [KEYWORDS[0]], companion: COMPANIONS[0], gender: "女性", visitType: "" },
  { language: "en", keywords: [KEYWORDS[1], KEYWORDS[5]], companion: COMPANIONS[3], gender: "男性", visitType: "" },
  { language: "en", keywords: [KEYWORDS[2]], companion: COMPANIONS[2], gender: "女性", visitType: "" },
  { language: "en", keywords: [KEYWORDS[3], KEYWORDS[0]], companion: COMPANIONS[1], gender: "男性", visitType: "" },
  { language: "en", keywords: [KEYWORDS[4]], companion: COMPANIONS[0], gender: "女性", visitType: "" },
  { language: "en", keywords: [KEYWORDS[6], KEYWORDS[5], KEYWORDS[1]], companion: COMPANIONS[3], gender: "男性", visitType: "" },
];

function score(text, c) {
  const { keywords, language, companion } = c;
  const fail = [];
  const ja = language === "ja";
  if (ja) {
    if (!text.includes("熱海の貸別荘")) fail.push("heading");
  } else if (!/private villa in atami/i.test(text)) fail.push("heading");

  const fireworksOn = keywords.includes("花火を宿から見られた");
  const hasFireworks = /花火|firework/i.test(text);
  if (fireworksOn && !hasFireworks) fail.push("fireworks-missing");
  if (!fireworksOn && hasFireworks) fail.push("fireworks-unselected");
  if (fireworksOn && /必ず花火|いつも花火|毎晩|毎回花火|花火が必ず|always visible|every night|fireworks are always/i.test(text)) {
    fail.push("fireworks-always");
  }

  const banned = ["温泉", "露天", "飲み放題", "飲み", "ダーツ", "カラオケ", "ハシゴ酒", "接客", "スタッフ", "フロント", "料理", "食事", "朝食", "夕食", "レストラン", "駅ちか", "駅近", "徒歩", "料金", "無料", "円", "3℃", "３℃", "3度", "サウナ", "送迎", "プール", "整体", "古着", "居酒屋", "バー", "男性", "女性"];
  for (const b of banned) if (text.includes(b)) fail.push(`forbidden:${b}`);
  if (companion === "一人" && /一人と|ひとりと|with solo/i.test(text)) fail.push("solo-with");
  if (companion === "夫婦" && /夫婦と|with (a )?couple/i.test(text)) fail.push("couple-with");
  if (/恋人、夫婦|夫婦、恋人/.test(text)) fail.push("couple-listed-with-partner");
  if (/夕日|夕陽|sunset|東側/i.test(text)) fail.push("sunset-or-direction");
  const sunriseOn = keywords.includes("朝日が見えた");
  const hasSunrise = /朝日|朝陽|\bsunrise\b/i.test(text);
  if (sunriseOn && !hasSunrise) fail.push("sunrise-missing");
  if (!sunriseOn && hasSunrise) fail.push("sunrise-unselected");
  if (sunriseOn && /毎朝|毎日|通年|必ず朝|every morning|every day|year-round|always rises/i.test(text)) {
    fail.push("sunrise-always");
  }

  if (!ja) {
    const enBanned = [
      [/\bonsen\b|hot spring/i, "onsen"],
      [/\bbar\b|all-you-can-drink|\bdarts\b|\bkaraoke\b|bar hop/i, "bar-drink"],
      [/\bstaff\b|front desk|reception desk/i, "staff"],
      [/\bmeals?\b|breakfast|dinner/i, "meals"],
      [/walking distance|for free|free of charge|\bprice\b|¥|\$\d|3\s*°?\s*c|3 degrees/i, "unverified"],
      [/\b(male|female|man|woman|men|women)\b/i, "gender"],
    ];
    for (const [re, name] of enBanned) if (re.test(text)) fail.push(`forbidden:${name}`);
  }

  const themes = {
    "景色・夜景がよかった": /景色|夜景|眺め|眺望|\bviews?\b|night\s*views?/i,
    "貸切一軒家で気がねなく過ごせた": /貸切|一軒家|気がね|気兼ね|丸ごと|whole house|to ourselves|entire house|private house/i,
    "岩風呂がよかった": /岩風呂|rock bath/i,
    "朝日が見えた": /朝日|朝陽|\bsunrise\b/i,
    "デッキでBBQを楽しめた": /デッキ|\bBBQ\b|\bdeck\b|barbecue/i,
    "花火を宿から見られた": /花火|firework/i,
    "山の上が静かで落ち着いていた": /静か|落ち着|閑静|quiet|calm|peaceful/i,
  };
  for (const kw of keywords) {
    if (themes[kw] && !themes[kw].test(text)) fail.push(`missing:${kw}`);
  }
  const concern = c.concern || "";
  if (!keywords.includes("岩風呂がよかった") && /岩風呂|rock bath/i.test(text) && !/岩風呂|rock bath/i.test(concern)) fail.push("unselected:岩風呂");
  if (!keywords.includes("デッキでBBQを楽しめた") && /デッキ|\bBBQ\b|\bdeck\b|barbecue/i.test(text)) fail.push("unselected:BBQ");

  const tail = text.trim().replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/gu, "");
  if (!/[。！？.!?」』）)]$/.test(tail)) fail.push("truncated");
  return fail;
}

function staticChecks() {
  const stores = readFileSync(join(root, "src/config/stores.ts"), "utf8");
  const actions = readFileSync(join(root, "src/app/actions.ts"), "utf8");
  const start = stores.indexOf('"sanensou": {');
  const end = stores.indexOf("// マスターテンプレート", start);
  const block = start >= 0 && end > start ? stores.slice(start, end) : "";
  const fails = [];
  if (!block) fails.push("sanensou block missing");
  if (!block.includes('placeId: ""')) fails.push("placeId");
  if (!block.includes("https://share.google/TRhm8jBJ9NjvFXlVj")) fails.push("googleMapsUrl");
  if (/reviewMode\s*:/.test(block)) fails.push("reviewMode set");
  if (!block.includes("singlePageLayout: true")) fails.push("singlePageLayout");
  if (!block.includes('primaryColor: "#b35f18"')) fails.push("primary");
  if (!block.includes('secondaryColor: "#242424"')) fails.push("secondary");
  if (!/rating:\s*\{[^}]*default:\s*0/.test(block)) fails.push("rating-default-0");
  if (!block.includes("directContact") || !/lineUrl:\s*""/.test(block)) fails.push("direct-contact-off");
  const page = readFileSync(join(root, "src/app/[storeId]/page.tsx"), "utf8");
  if (!page.includes("下書きを作る") || !page.includes("とばしてGoogleで書く")) fails.push("soft-cta");
  if (!page.includes("気になった点（任意）")) fails.push("concern-field");
  if (!page.includes("disabled={isVilla ? false : !copied}")) fails.push("google-gated");
  if (!/staffName:\s*\{\s*enabled:\s*false/.test(block)) fails.push("staffName");
  if (!/visitType:\s*\{\s*enabled:\s*false/.test(block)) fails.push("visitType-off");
  const companionBlock = block.split("companion:")[1]?.split("gender:")[0] || "";
  if (!companionBlock.includes('"夫婦"')) fails.push("companion-couple");
  if (companionBlock.includes('"一人"')) fails.push("companion-solo-in-ui");
  if (!actions.includes('"夫婦": "couple"')) fails.push("companionEn-couple");
  for (const kw of KEYWORDS) {
    if (!block.includes(`"${kw}"`)) fails.push(`ui-key:${kw}`);
    const asKey = new RegExp(`"${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s*:`);
    if (!asKey.test(actions)) fails.push(`variation-or-context:${kw}`);
    const contexts = (actions.split("const keywordContextsEn")[1] || "").split("const selectedContextsEn")[0];
    const variations = actions.split("const keywordVariations")[1]?.split("const companionEn")[0] || "";
    if (!asKey.test(variations)) fails.push(`keywordVariations:${kw}`);
    if (!asKey.test(contexts)) fails.push(`keywordContextsEn:${kw}`);
  }
  if (!actions.includes('activityType: "宿泊"')) fails.push("activityType");
  if (!actions.includes("熱海の貸別荘")) fails.push("heading-ja");
  const policy = readFileSync(join(root, "src/lib/sanensouPolicy.ts"), "utf8");
  if (!/\/private villa in atami\/i/.test(policy)) fails.push("heading-en-ci");
  if (actions.includes('text.includes("Private villa in Atami")') || policy.includes('text.includes("Private villa in Atami")')) fails.push("heading-en-exact");
  if (/exact phrase ["']Private villa in Atami["']/.test(actions)) fails.push("heading-en-forced-case");
  if (!actions.includes('const isSanensou = storeId === "sanensou"')) fails.push("isSanensou");
  const enLine = block.split("en: [")[1]?.split("],")[0] || "";
  const expectedEn = [
    "Great views and night views",
    "Had the whole house to ourselves",
    "Loved the rock bath",
    "Enjoyed BBQ on the deck",
    "Watched fireworks from the villa",
    "Quiet and calm up in the mountains",
    "Watched the sunrise",
  ];
  for (const en of expectedEn) if (!enLine.includes(en)) fails.push(`en-label:${en}`);
  return fails;
}

function regressionNotes() {
  let diff = "";
  try {
    diff = execSync("git diff -U0 -- src/config/stores.ts src/app/actions.ts", {
      cwd: root,
      encoding: "utf8",
    });
  } catch (e) {
    return { deletedCount: -1, suspicious: [`git diff failed: ${e.message}`] };
  }
  const deleted = diff.split("\n").filter((l) => l.startsWith("-") && !l.startsWith("---"));
  const suspicious = deleted.filter((l) =>
    /barvel-koza|barvel|cebuocto|mimosa-koza|bar-replica|kinmaq-yokodai|ダーツ・ビリヤード無料|洋光台駅前|時間無制限飲み放題/.test(l)
  );
  return { deletedCount: deleted.length, suspicious };
}

function scorerSelfCheck() {
  const rows = [
    {
      name: "ja views pass",
      text: "熱海の貸別荘に家族と泊まりました。海と街の景色がよかったです。",
      c: { language: "ja", keywords: [KEYWORDS[0]], companion: "家族" },
      expect: [],
    },
    {
      name: "fireworks only when selected",
      text: "熱海の貸別荘に泊まりました。景色がよかったです。花火が見えました。",
      c: { language: "ja", keywords: [KEYWORDS[0]], companion: "家族" },
      expect: ["fireworks-unselected"],
    },
    {
      name: "solo must not use 一人と",
      text: "熱海の貸別荘に一人と泊まりに行きました。景色がよかったです。",
      c: { language: "ja", keywords: [KEYWORDS[0]], companion: "一人" },
      expect: ["solo-with"],
    },
    {
      name: "en heading",
      text: "Private villa in Atami. The night view was lovely.",
      c: { language: "en", keywords: [KEYWORDS[0]], companion: "友達" },
      expect: [],
    },
    {
      name: "en heading lowercase",
      text: "private villa in Atami. The night view was lovely.",
      c: { language: "en", keywords: [KEYWORDS[0]], companion: "友達" },
      expect: [],
    },
    {
      name: "en heading missing",
      text: "The night view was lovely.",
      c: { language: "en", keywords: [KEYWORDS[0]], companion: "友達" },
      expect: ["heading"],
    },
    {
      name: "couple must use 夫婦で",
      text: "熱海の貸別荘に夫婦と泊まりに行きました。景色がよかったです。",
      c: { language: "ja", keywords: [KEYWORDS[0]], companion: "夫婦" },
      expect: ["couple-with"],
    },
    {
      name: "couple sentence ok",
      text: "熱海の貸別荘に夫婦で泊まりました。景色がよかったです。",
      c: { language: "ja", keywords: [KEYWORDS[0]], companion: "夫婦" },
      expect: [],
    },
    {
      name: "sunrise only when selected",
      text: "熱海の貸別荘に泊まりました。景色がよかったです。朝日が見えました。",
      c: { language: "ja", keywords: [KEYWORDS[0]], companion: "家族" },
      expect: ["sunrise-unselected"],
    },
  ];
  const fails = [];
  for (const row of rows) {
    const got = score(row.text, row.c);
    const missing = row.expect.filter((e) => !got.includes(e));
    const extra = got.filter((e) => !row.expect.includes(e));
    if (missing.length || extra.length) fails.push(`${row.name}: got ${got.join(",") || "-"}`);
  }
  return fails;
}

function prepareTempActions() {
  const src =
    "const console = { log() {}, warn() {}, error(...a: any[]) { globalThis.console.error(...a); } };\n" +
    readFileSync(join(root, "src/app/actions.ts"), "utf8")
      .replace(/^"use server";\s*/m, "")
      .replace(/from ["']@\/lib\/reviewParams["']/, 'from "../src/lib/reviewParams"')
      .replace(/from ["']@\/lib\/sanensouPolicy["']/, 'from "../src/lib/sanensouPolicy"')
      .replace(/setInterval\(\(\) => \{[\s\S]*?\}, 60000\);/, "/* rate-limit cleanup disabled in QA */");
  const tmp = join(root, "scripts/_actions.qa.tmp.ts");
  writeFileSync(tmp, src);
  return tmp;
}

function generateOnce(payload) {
  const tsRunner = join(root, "scripts/_qa-runner.tmp.ts");
  writeFileSync(
    tsRunner,
    `import { generateReview } from "./_actions.qa.tmp";
async function main() {
  const p = ${JSON.stringify(payload)} as any;
  const t = await generateReview(
    p.keywords, "", p.rating ?? 5, p.companion, p.gender, p.visitType, p.language, p.clientId, "sanensou", p.concern || ""
  );
  process.stdout.write(t);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
`
  );
  const tsxBin = join(root, "node_modules/.bin/tsx");
  const r = spawnSync(tsxBin, [tsRunner], {
    cwd: root,
    env: { ...process.env, NODE_NO_WARNINGS: "1" },
    encoding: "utf8",
    timeout: 180000,
  });
  try {
    unlinkSync(tsRunner);
  } catch {}
  if (r.stdout) {
    const lines = r.stdout
      .split(/\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => !l.startsWith("✅") && !l.startsWith("🚀") && !l.startsWith("🎲"));
    const candidates = lines.filter((l) => l.length > 40);
    r.stdout = (candidates[candidates.length - 1] || lines[lines.length - 1] || "").trim();
  }
  return r;
}

function writeReport({ staticFails, scorerFails, regression, rows, pass, generated }) {
  const outDir = join(root, "docs/reports");
  mkdirSync(outDir, { recursive: true });
  const mdPath = join(outDir, "2026-11-29-sanensou-keyword-qa.md");
  const criteria = [
    ["a", "選択項目が本文に出る", generated ? "生成結果の missing:* を参照" : "NOT RUN"],
    ["b", "禁止語 0", generated ? "生成結果の forbidden:* を参照" : "NOT RUN"],
    ["c", "花火は選択時のみ", generated ? "生成結果の fireworks-* を参照" : "NOT RUN"],
    ["d", "業態誤認 0", generated ? "生成結果の forbidden（バー・飲み・整体など）を参照" : "NOT RUN"],
    ["e", "未確認事実 0", generated ? "生成結果の forbidden（温泉・料金・徒歩・3℃など）を参照" : "NOT RUN"],
    ["f", "見出し（熱海の貸別荘 / Private villa in Atami）", generated ? "生成結果の heading を参照" : "NOT RUN"],
    ["g", "文が途中切れでない", generated ? "生成結果の truncated を参照" : "NOT RUN"],
  ];
  const lines = [
    "# sanensou keyword QA",
    "",
    "Date: 2026-11-29",
    generated
      ? `Result: **${pass}/${CASES.length}** generated reviews passed the checker`
      : "Result: **生成QAは未実施**（この環境に `OPENAI_API_KEY` が無い。口コミ本文は生成していない）",
    "",
    "対象は `/sanensou` のみ。legacy-generator。`reviewMode` なし。本番には出していない。",
    "アンケート改訂: 来店タイプは無効（生成には `\"\"`。山縁荘は旅行・観光固定）。同行は家族 / 友達 / 恋人 / 夫婦。キーワードは7（岩風呂がよかった、朝日が見えた）。",
    "",
    "## 生成QA（約20件）",
    "",
    generated
      ? "OpenAI（gpt-4o-mini、本番の `generateReview`）で生成した。"
      : "日14・英6の組み合わせは `scripts/qa-sanensou-keywords.mjs` の `CASES` に定義済み。APIキーが無いため、合否は付けていない。",
    "",
    "| # | 基準 | 結果 |",
    "|---|------|------|",
    ...criteria.map(([id, name, result]) => `| ${id} | ${name} | ${result} |`),
    "",
  ];
  if (generated) {
    lines.push("| # | lang | keywords | companion | visit | ok | fails | sample |");
    lines.push("|---|------|----------|-----------|-------|----|-------|--------|");
    for (const row of rows) {
      lines.push(
        `| ${row.i} | ${row.language} | ${row.keywords.join(" / ")} | ${row.companion} | ${row.visitType} | ${row.ok ? "PASS" : "FAIL"} | ${row.fails.join(", ") || "-"} | ${String(row.text).replace(/\|/g, "/").replace(/\n/g, " ").slice(0, 80)} |`
      );
    }
    lines.push("");
  } else {
    lines.push("再実行: `node --env-file=.env.local scripts/qa-sanensou-keywords.mjs`");
    lines.push("");
  }
  lines.push("## 静的チェック（生成ではない）");
  lines.push("");
  lines.push(staticFails.length ? `FAIL: ${staticFails.join(", ")}` : "PASS: 日本語キーが UI / keywordVariations / keywordContextsEn で一致。placeId は空。googleMapsUrl は共有URL。reviewMode なし。activityType は宿泊。見出し文言あり。");
  lines.push("");
  lines.push("## 判定関数の自己テスト（手書き短文。生成結果ではない）");
  lines.push("");
  lines.push(scorerFails.length ? `FAIL: ${scorerFails.join(" / ")}` : "PASS: 見出し、花火の未選択、一人と泊まり、夫婦と、夫婦で、朝日の未選択、英語見出し（大文字小文字を問わない。無い場合は不合格）を判定できた。生成結果ではない。");
  lines.push("");
  lines.push("## 既存店の diff");
  lines.push("");
  lines.push(`actions.ts / stores.ts の削除行: ${regression.deletedCount}`);
  lines.push(
    regression.suspicious.length
      ? `要確認: ${regression.suspicious.join(" || ")}`
      : "既存店のキーワード行や storeId を削除した行は無い。"
  );
  lines.push("");
  writeFileSync(mdPath, lines.join("\n"));
  console.log(`Wrote ${mdPath}`);
}

const POLICY_CASES = [
  { id: "star1-empty", language: "ja", rating: 1, keywords: [], concern: "", companion: "家族", gender: "男性", visitType: "" },
  { id: "star1-concern", language: "ja", rating: 1, keywords: [], concern: "岩風呂がぬるかった", companion: "家族", gender: "女性", visitType: "" },
  { id: "star3-both", language: "ja", rating: 3, keywords: ["景色・夜景がよかった"], concern: "夜が少し騒がしかった", companion: "夫婦", gender: "男性", visitType: "" },
  { id: "star5-positives", language: "ja", rating: 5, keywords: ["景色・夜景がよかった"], concern: "", companion: "友達", gender: "女性", visitType: "" },
];

function scorePolicy(text, c) {
  const r = spawnSync(join(root, "node_modules/.bin/tsx"), [
    "scripts/score-sanensou-draft.ts",
    JSON.stringify({
      text,
      lang: c.language || "ja",
      keywords: c.keywords || [],
      companion: c.companion || "家族",
      concern: c.concern || "",
      rating: c.rating ?? 0,
    }),
  ], { cwd: root, encoding: "utf8" });
  if (r.status !== 0) return [`score-error:${(r.stderr || r.stdout || "").slice(0, 200)}`];
  return JSON.parse(r.stdout || "[]");
}

const BAD_POLICY_FIXTURES = [
  {
    id: "star1-empty",
    text: "熱海の貸別荘に家族と泊まりました。静かな環境が魅力的でした。Wi-Fiの接続も良好で、快適に過ごすことができました。また、駐車場が完備されている点も助かりました。全体的に満足な滞在でしたが、気になる点は特にありませんでした。",
  },
  {
    id: "star1-empty",
    text: "熱海の貸別荘に家族と泊まりました。家族と一緒に過ごす時間を楽しみましたが、気になった点は特にありませんでした。山縁荘での滞在は印象に残りました。",
  },
  {
    id: "star1-concern",
    text: "熱海の貸別荘に泊まりました。施設は静かで落ち着いた雰囲気があり、周りの自然も素晴らしかった。ただ、岩風呂がぬるかったのが少し残念だった。その点を除けば全体的には良い体験だった。また訪れたいと思える場所だった。",
  },
  {
    id: "star1-concern",
    text: "熱海の貸別荘に泊まりました。岩風呂がぬるかったのが気になった。全体的には、熱海の貸別荘での滞在は良い思い出になった。",
  },
  {
    id: "star3-both",
    text: "熱海の貸別荘に夫婦で泊まりました。景色がよかったです。夜が少し騒がしかった。全体的には楽しめました。良い体験ができました。",
  },
  {
    id: "star5-positives",
    text: "熱海の貸別荘に友達と泊まりました。景色がよかったです。夜の星空も綺麗だった。自然に囲まれて、また訪れたいと思いました。",
  },
];

function fixturePolicyFails() {
  const fails = [];
  for (const fixture of BAD_POLICY_FIXTURES) {
    const spec = POLICY_CASES.find((c) => c.id === fixture.id);
    const issues = scorePolicy(fixture.text, spec);
    if (fixture.id === "star1-empty" && !issues.some((i) => i.startsWith("amenity:") || i.startsWith("praise:") || i.startsWith("extra:"))) {
      fails.push("fixture-star1-empty-should-fail");
    }
    if (fixture.id === "star1-concern" && issues.includes("unselected:岩風呂")) fails.push("fixture-concern-rock-bath-rejected");
    if (fixture.id === "star1-concern" && !issues.some((i) => i === "revisit" || i.startsWith("softened:") || i.startsWith("cancel:") || i.startsWith("praise:"))) {
      fails.push("fixture-star1-concern-should-fail");
    }
    if (fixture.id === "star5-positives" && !issues.includes("extra:starry-sky") && !issues.includes("revisit") && !issues.includes("extra:quiet")) {
      fails.push("fixture-star5-should-fail");
    }
    if (fixture.id === "star3-both" && !issues.includes("cancel:全体的には")) fails.push("fixture-star3-wrapup");
    if (fixture.id === "star1-empty" && fixture.text.includes("楽しみました") && !issues.some((i) => i === "praise:楽し" || i.startsWith("praise:印象"))) {
      fails.push("fixture-star1-enjoy-should-fail");
    }
    if (!issues.length) fails.push(`fixture-${fixture.id}-unexpected-pass`);
  }
  return fails;
}

function main() {
  const policy = spawnSync(join(root, "node_modules/.bin/tsx"), ["scripts/test-sanensou-policy.ts"], {
    cwd: root,
    encoding: "utf8",
  });
  if (policy.stdout) process.stdout.write(policy.stdout);
  if (policy.stderr) process.stderr.write(policy.stderr);
  const staticFails = staticChecks();
  if (policy.status !== 0) staticFails.push("policy-unit");
  const scorerFails = scorerSelfCheck().concat(fixturePolicyFails());
  const regression = regressionNotes();
  if (!process.env.OPENAI_API_KEY) {
    writeReport({ staticFails, scorerFails, regression, rows: [], pass: 0, generated: false });
    console.error("OPENAI_API_KEY is not set. Generation QA was not run.");
    process.exit(staticFails.length || scorerFails.length ? 1 : 0);
  }
  const tmp = prepareTempActions();
  const rows = [];
  let pass = 0;
  for (let i = 0; i < CASES.length; i++) {
    const c = CASES[i];
    const payload = { ...c, clientId: `qa-sanensou-${i}-${Date.now()}` };
    process.stderr.write(`#${i + 1}/${CASES.length} ${c.language} ${c.keywords.join("+")}\n`);
    const r = generateOnce(payload);
    const text = (r.stdout || "").trim();
    const fails = r.status !== 0 || !text ? ["generate-fail"] : score(text, c);
    if (fails.length === 0) pass += 1;
    rows.push({ i: i + 1, ...c, text, fails, ok: fails.length === 0 });
  }
  console.log("\n## policy samples (full text)");
  let policyPass = 0;
  for (const c of POLICY_CASES) {
    const r = generateOnce({ ...c, clientId: `qa-policy-${c.id}-${Date.now()}` });
    const text = (r.stdout || "").trim();
    const fails = r.status !== 0 || !text ? ["generate-fail"] : scorePolicy(text, c);
    console.log(`\n### ${c.id} star=${c.rating} concern=${c.concern || "-"}`);
    console.log(text);
    console.log(fails.length ? `FAIL ${fails.join(", ")}` : "PASS");
    if (!fails.length) policyPass += 1;
  }
  try {
    unlinkSync(tmp);
  } catch {}
  writeReport({ staticFails, scorerFails, regression, rows, pass, generated: true });
  console.log(`Pass ${pass}/${CASES.length}; policy ${policyPass}/${POLICY_CASES.length}`);
  process.exit(pass === CASES.length && policyPass === POLICY_CASES.length && staticFails.length === 0 ? 0 : 1);
}

main();
