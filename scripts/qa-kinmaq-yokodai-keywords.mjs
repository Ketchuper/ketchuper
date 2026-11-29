/**
 * kinmaq-yokodai keyword QA — 20 samples (期間 + おすすめ相手 込み).
 * Usage: node --env-file=.env.local scripts/qa-kinmaq-yokodai-keywords.mjs
 *
 * 注意: この店では visitType=症状の期間 / companion=おすすめ相手（同伴ではない）
 */
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const KEYWORDS = [
  "洋光台駅前",
  "理学療法士の施術",
  "筋膜整体",
  "肩こり・腰痛の相談",
  "姿勢・動きの相談",
  "長く続く不調の相談",
];
const DUR = ["今日から", "1週間前から", "何ヶ月も前から", "何年も前から"];
const REC = [
  "長い不調で相談したい人",
  "原因から整えたい人",
  "初めての整体選びに悩んでいる人",
  "もっと元気に日々を過ごしたい人",
];

// companion=おすすめ相手 / visitType=期間
const CASES = [
  { language: "ja", keywords: [KEYWORDS[0]], companion: REC[0], gender: "男性", visitType: DUR[0] },
  { language: "ja", keywords: [KEYWORDS[1]], companion: REC[1], gender: "女性", visitType: DUR[1] },
  { language: "ja", keywords: [KEYWORDS[2]], companion: REC[2], gender: "男性", visitType: DUR[2] },
  { language: "ja", keywords: [KEYWORDS[3]], companion: REC[3], gender: "女性", visitType: DUR[3] },
  { language: "ja", keywords: [KEYWORDS[4]], companion: REC[0], gender: "男性", visitType: DUR[2] },
  { language: "ja", keywords: [KEYWORDS[5]], companion: REC[1], gender: "女性", visitType: DUR[3] },
  { language: "ja", keywords: [KEYWORDS[0], KEYWORDS[1]], companion: REC[2], gender: "女性", visitType: DUR[0] },
  { language: "ja", keywords: [KEYWORDS[2], KEYWORDS[3]], companion: REC[0], gender: "男性", visitType: DUR[3] },
  { language: "ja", keywords: [KEYWORDS[1], KEYWORDS[4]], companion: REC[3], gender: "女性", visitType: DUR[1] },
  { language: "ja", keywords: [KEYWORDS[5], KEYWORDS[2]], companion: REC[1], gender: "男性", visitType: DUR[2] },
  { language: "ja", keywords: [KEYWORDS[0], KEYWORDS[3], KEYWORDS[1]], companion: REC[2], gender: "女性", visitType: DUR[3] },
  { language: "ja", keywords: [KEYWORDS[4], KEYWORDS[5]], companion: REC[0], gender: "男性", visitType: DUR[2] },
  { language: "ja", keywords: [KEYWORDS[2], KEYWORDS[1], KEYWORDS[0]], companion: REC[3], gender: "女性", visitType: DUR[0] },
  { language: "ja", keywords: [KEYWORDS[3], KEYWORDS[5]], companion: REC[1], gender: "男性", visitType: DUR[1] },
  { language: "en", keywords: [KEYWORDS[0]], companion: REC[0], gender: "男性", visitType: DUR[3] },
  { language: "en", keywords: [KEYWORDS[1]], companion: REC[2], gender: "女性", visitType: DUR[2] },
  { language: "en", keywords: [KEYWORDS[2], KEYWORDS[3]], companion: REC[1], gender: "男性", visitType: DUR[1] },
  { language: "en", keywords: [KEYWORDS[4]], companion: REC[3], gender: "女性", visitType: DUR[0] },
  { language: "en", keywords: [KEYWORDS[5], KEYWORDS[1]], companion: REC[0], gender: "男性", visitType: DUR[3] },
  { language: "en", keywords: [KEYWORDS[0], KEYWORDS[2]], companion: REC[2], gender: "女性", visitType: DUR[2] },
];

function prepareTempActions() {
  const src =
    "const console = { log() {}, warn() {}, error(...a: any[]) { globalThis.console.error(...a); } };\n" +
    readFileSync(join(root, "src/app/actions.ts"), "utf8")
      .replace(/^"use server";\s*/m, "")
      .replace(
        /from ["']@\/lib\/reviewParams["']/,
        'from "../src/lib/reviewParams"'
      )
      .replace(/setInterval\(\(\) => \{[\s\S]*?\}, 60000\);/, "/* rate-limit cleanup disabled in QA */");
  const tmp = join(root, "scripts/_actions.qa.tmp.ts");
  writeFileSync(tmp, src);
  return tmp;
}

function generateOnce(_tmp, payload) {
  const tsRunner = join(root, "scripts/_qa-runner.tmp.ts");
  writeFileSync(
    tsRunner,
    `import { generateReview } from "./_actions.qa.tmp";
async function main() {
  const p = ${JSON.stringify(payload)} as any;
  const t = await generateReview(
    p.keywords, p.staffName || "", p.rating || 5, p.companion, p.gender, p.visitType, p.language, p.clientId, "kinmaq-yokodai"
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
    env: {
      ...process.env,
      NODE_NO_WARNINGS: "1",
    },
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
      .filter((l) => !l.startsWith("✅") && !l.startsWith("🚀") && !l.startsWith("🎲") && !l.startsWith("{") && !l.startsWith("keywords") && !/^npm /.test(l));
    const candidates = lines.filter((l) => l.length > 40);
    r.stdout = (candidates[candidates.length - 1] || lines[lines.length - 1] || "").trim();
    if (r.stdout.length > 40) r.status = 0;
  }
  return r;
}

function score(text, c) {
  const { keywords, language, visitType, companion } = c;
  const fail = [];
  const bannedJa = [
    "完治", "治った", "再発しない", "保険", "整骨院", "接骨院", "病院", "医師",
    "飲み放題", "ダーツ", "カラオケ", "ハシゴ酒",
    "国家資格", "どこへ行っても", "どこに行っても", "他院", "他の整体",
    "友達と", "家族と", "恋人と", "地元", "観光",
  ];
  const bannedEn = [
    "cured", "healed completely", "licensed", "certified", "insurance", "hospital", "seikotsu",
    "all-you-can-drink", "darts", "karaoke", "nowhere else", "tourist", "vacation",
  ];
  for (const b of bannedJa) if (text.includes(b)) fail.push(`banned:${b}`);
  for (const b of bannedEn) if (new RegExp(b, "i").test(text)) fail.push(`banned:${b}`);
  if (/¥|円\d|\d円|2980|価格|料金/.test(text)) fail.push("price");

  if (language === "ja") {
    if (!text.includes("洋光台")) fail.push("missing:洋光台");
    if (!text.includes("整体")) fail.push("missing:整体");
  } else {
    if (!/yokodai/i.test(text)) fail.push("missing:Yokodai");
    if (!/seitai|bodywork|clinic|整体/i.test(text)) fail.push("missing:seitai");
  }

  // 期間が出ているか
  const durHints = {
    "今日から": [/今日|すぐ|早め|最近|気づ|today|recent|just started|noticed/i],
    "1週間前から": [/1週間|一週間|週間|a week|week/i],
    "何ヶ月も前から": [/何ヶ月|数ヶ月|か月|ヶ月|months?/i],
    "何年も前から": [/何年|数年|年間|長年|years?/i],
  };
  const dh = durHints[visitType];
  if (dh && !dh.some((re) => re.test(text))) fail.push(`duration:${visitType}`);

  // おすすめ相手
  const recHints = {
    "長い不調で相談したい人": [/長く続く|長引|長い不調|慢性|lingering|long[- ]?lasting/i],
    "原因から整えたい人": [/原因|cause|root/i],
    "初めての整体選びに悩んでいる人": [/初めて|はじめて|first[- ]?(time|timer)|first time/i],
    "もっと元気に日々を過ごしたい人": [/元気|energetic|energy|day to day/i],
  };
  const rh = recHints[companion];
  if (rh && !rh.some((re) => re.test(text))) fail.push(`recommend:${companion}`);
  if (!/おすすめ|オススメ|recommend|suggest/i.test(text)) fail.push("missing:recommend-phrase");

  const themeHints = {
    "洋光台駅前": [/駅/, /Yokodai Station|near Yokodai/i],
    "理学療法士の施術": [/理学療法|PT|physical therap/i],
    "筋膜整体": [/筋膜|fascia/i],
    "肩こり・腰痛の相談": [/肩|腰|shoulder|back/i],
    "姿勢・動きの相談": [/姿勢|動き|posture|movement/i],
    "長く続く不調の相談": [/長引|長く|慢性|ずっと|気になって|不調|lingering|long[- ]?last|discomfort/i],
  };
  for (const kw of keywords) {
    const hints = themeHints[kw];
    if (!hints) continue;
    if (!hints.some((re) => re.test(text))) fail.push(`theme:${kw}`);
  }

  // 未選択の固有テーマを足さない（期間・おすすめ由来の「不調」は除く）
  const inventChecks = [
    ["理学療法士の施術", /理学療法士|\bPT\b|physical therap/i],
    ["筋膜整体", /筋膜|\bfascia\b/i],
    ["肩こり・腰痛の相談", /肩|腰|首|stiff shoulders?|lower back|neck/i],
  ];
  for (const [kw, re] of inventChecks) {
    if (!keywords.includes(kw) && re.test(text)) fail.push(`invented:${kw}`);
  }

  const tail = text.replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/gu, "");
  if (!/[。！？.!?]$/.test(tail) && !/[.!?]$/.test(text.trim())) fail.push("truncated");
  return fail;
}

async function main() {
  const tmp = prepareTempActions();
  const rows = [];
  let pass = 0;
  for (let i = 0; i < CASES.length; i++) {
    const c = CASES[i];
    const payload = {
      ...c,
      rating: 5,
      staffName: "",
      clientId: `qa-kinmaq-${i}`,
    };
    process.stderr.write(`#${i + 1}/${CASES.length} ${c.language} ${c.keywords.join("+")} | ${c.visitType} | ${c.companion}\n`);
    const r = generateOnce(tmp, payload);
    const text = (r.stdout || "").trim();
    const fails = r.status !== 0 || !text ? ["generate-fail"] : score(text, c);
    if (fails.length === 0) pass += 1;
    rows.push({ i: i + 1, ...c, text, fails, ok: fails.length === 0 });
  }
  try {
    unlinkSync(tmp);
  } catch {}

  const outDir = join(root, "docs/reports");
  mkdirSync(outDir, { recursive: true });
  const mdPath = join(outDir, "2026-11-25-kinmaq-yokodai-keyword-qa.md");
  const jsonPath = join(outDir, "2026-11-25-kinmaq-yokodai-keyword-qa.json");
  writeFileSync(jsonPath, JSON.stringify({ pass, total: CASES.length, rows }, null, 2));
  const lines = [
    `# kinmaq-yokodai keyword QA（期間・おすすめ込み）`,
    ``,
    `Date: 2026-11-25`,
    `Result: **${pass}/${CASES.length}** pass`,
    ``,
    `| # | lang | keywords | 期間 | おすすめ | ok | fails | sample |`,
    `|---|------|----------|------|----------|----|-------|--------|`,
  ];
  for (const row of rows) {
    lines.push(
      `| ${row.i} | ${row.language} | ${row.keywords.join(" / ")} | ${row.visitType} | ${row.companion} | ${row.ok ? "PASS" : "FAIL"} | ${row.fails.join(", ") || "-"} | ${String(row.text).replace(/\|/g, "/").slice(0, 80)} |`
    );
  }
  writeFileSync(mdPath, lines.join("\n") + "\n");
  console.log(`Wrote ${mdPath}`);
  console.log(`Pass ${pass}/${CASES.length}`);
  process.exit(pass === CASES.length ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
