import { readFileSync } from "fs";
import { join } from "path";
import { generateRandomParams, samplePersonaVoice } from "../src/lib/reviewParams";
import {
  buildDirectContactMessage,
  buildDirectContactUrl,
  concernWasSoftened,
  directContactVisible,
  sanensouCanDraft,
  sanensouDraftIssues,
  sanensouEnPolicyLines,
  sanensouFallbackDraft,
  sanensouJaPolicyLines,
  sanensouReviewOk,
} from "../src/lib/sanensouPolicy";

const root = join(__dirname, "..");
let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) {
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  }
}

check("star unselected means no draft yet", sanensouCanDraft(0) === false);
check("star 1 can draft with no positives", sanensouCanDraft(1) === true);
check("star 5 can draft", sanensouCanDraft(5) === true);

const lukewarm = "熱海の貸別荘に泊まりました。岩風呂がぬるかった。";
check(
  "concern about the rock bath is kept even if it was not a selected positive",
  sanensouReviewOk(lukewarm, "ja", [], "家族", "岩風呂がぬるかった")
);
check(
  "unselected rock bath without a concern still fails",
  sanensouReviewOk(lukewarm, "ja", [], "家族", "") === false
);
check(
  "missing heading fails",
  sanensouReviewOk("岩風呂がぬるかった。", "ja", [], "家族", "岩風呂がぬるかった") === false
);
check(
  "star 5 positives do not require a complaint",
  sanensouReviewOk("熱海の貸別荘に泊まりました。景色がよかったです。", "ja", ["景色・夜景がよかった"], "家族", "")
);
check(
  "unselected fireworks still fail",
  sanensouReviewOk("熱海の貸別荘に泊まりました。花火が見えました。", "ja", [], "家族", "") === false
);

const ja1 = sanensouJaPolicyLines(1, "岩風呂がぬるかった");
check("ja policy keeps the concern", ja1.includes("岩風呂がぬるかった"));
check("ja policy forbids softening", ja1.includes("少し気になった程度"));
check("ja policy has no 適度な評価", !ja1.includes("適度な評価"));
check("ja policy has no 小さな不満を入れても良い", !ja1.includes("小さな不満を入れても良い"));
check("softened draft is detected", concernWasSoftened("岩風呂がぬるかった", "少し気になった程度でした。"));
check("literal complaint is not flagged as softened", concernWasSoftened("岩風呂がぬるかった", "岩風呂がぬるかった。") === false);

const both = sanensouJaPolicyLines(3, "夜が少し騒がしかった");
check("star 3 policy keeps the concern", both.includes("夜が少し騒がしかった") && both.includes("打ち消さない"));
const en5 = sanensouEnPolicyLines(5, "");
check("star 5 english soft says write freely", en5.includes("Write freely like a real guest"));
check("star 5 english soft allows a light would-come-back closing", en5.includes("would come back") && en5.includes("fine for higher ratings"));
const en1 = sanensouEnPolicyLines(1, "");
check("star 1 english still invents no concern", en1.includes("Do not invent one"));
check("star 1 english still blocks invented would-come-back", en1.includes("would come back") && en1.includes("unless the guest wrote"));

check("direct contact hidden without a url", directContactVisible({ enabled: false, lineUrl: "" }) === false);
check("direct contact hidden when disabled even with a url", directContactVisible({ enabled: false, lineUrl: "https://line.me/R/oaMessage/@san/" }) === false);
check("direct contact visible when enabled", directContactVisible({ enabled: true, lineUrl: "https://line.me/R/oaMessage/@san/" }));

const message = buildDirectContactMessage({
  rating: 1,
  concern: "岩風呂がぬるかった",
  keywords: [],
  draft: "熱海の貸別荘。岩風呂がぬるかった。",
});
check("line message includes star and concern", message.includes("星: 1") && message.includes("岩風呂がぬるかった"));
const line = buildDirectContactUrl("https://line.me/R/oaMessage/@san/", message);
check("oaMessage url carries the text", line.startsWith("https://line.me/R/oaMessage/@san/?") && line.includes(encodeURIComponent("岩風呂がぬるかった")));

const femaleLow = generateRandomParams("女性", 1, false, { matchTensionToRating: true });
const femaleLowDefault = generateRandomParams("女性", 1, false);
check("sanensou tension follows a 1-star rating", femaleLow.tension === 1);
check("other stores still floor female tension at 3", femaleLowDefault.tension >= 3);

const case1 = "熱海の貸別荘に家族と泊まりました。静かな環境が魅力的でした。Wi-Fiの接続も良好で、快適に過ごすことができました。また、駐車場が完備されている点も助かりました。全体的に満足な滞在でしたが、気になる点は特にありませんでした。";
const issues1 = sanensouDraftIssues({ text: case1, lang: "ja", keywords: [], companion: "家族", concern: "", rating: 1 });
check("today's star1 empty draft fails", sanensouReviewOk(case1, "ja", [], "家族", "", 1) === false);
check("star1 empty flags wifi", issues1.includes("amenity:wifi"));
check("star1 empty flags parking", issues1.includes("amenity:parking"));
check("star1 empty flags praise", issues1.some((i) => i.startsWith("praise:")));

const case2 = "熱海の貸別荘に泊まりました。施設は静かで落ち着いた雰囲気があり、周りの自然も素晴らしかった。ただ、岩風呂がぬるかったのが少し残念だった。その点を除けば全体的には良い体験だった。また訪れたいと思える場所だった。";
const issues2 = sanensouDraftIssues({ text: case2, lang: "ja", keywords: [], companion: "家族", concern: "岩風呂がぬるかった", rating: 1 });
check("concern rock bath is not unselected", !issues2.includes("unselected:岩風呂"));
check("star1 concern flags revisit", issues2.includes("revisit"));
check("star1 concern flags softening", issues2.includes("softened:少し"));
check("star1 concern flags invented praise", issues2.some((i) => i.startsWith("praise:") || i.startsWith("extra:") || i.startsWith("cancel:")));

const case3 = "熱海の貸別荘に友達と泊まりました。景色がよかったです。夜の星空も綺麗だった。自然に囲まれて、また訪れたいと思いました。";
const issues3 = sanensouDraftIssues({ text: case3, lang: "ja", keywords: ["景色・夜景がよかった"], companion: "友達", concern: "", rating: 5 });
check("star5 view is still present", !issues3.some((i) => i.startsWith("missing:景色")));
check("star5 flags starry sky", issues3.includes("extra:starry-sky"));
check("star5 flags nature", issues3.includes("extra:nature"));
check("star5 soft allows revisit", !issues3.includes("revisit"));

const enjoyed = "熱海の貸別荘に家族と泊まりました。家族と一緒に過ごす時間を楽しみましたが、気になった点は特にありませんでした。山縁荘での滞在は印象に残りました。";
const enjoyedIssues = sanensouDraftIssues({ text: enjoyed, lang: "ja", keywords: [], companion: "家族", concern: "", rating: 1 });
check("star1 楽しみました fails", enjoyedIssues.some((i) => i === "praise:楽し"));
check("star1 印象に残る fails", enjoyedIssues.some((i) => i.startsWith("praise:印象")));
check("star1 気になった点は特にありません fails", enjoyedIssues.some((i) => i.startsWith("cancel:気になった点は特に")));

const memory = "熱海の貸別荘に泊まりました。岩風呂がぬるかったのが気になった。全体的には、熱海の貸別荘での滞在は良い思い出になった。";
const memoryIssues = sanensouDraftIssues({ text: memory, lang: "ja", keywords: [], companion: "家族", concern: "岩風呂がぬるかった", rating: 1 });
check("cancellation does not reject the concern's rock bath", !memoryIssues.includes("unselected:岩風呂"));
check("全体的には fails at star 1", memoryIssues.includes("cancel:全体的には"));
check("良い思い出 fails at star 1", memoryIssues.includes("praise:良い") && memoryIssues.includes("praise:思い出"));

const wrap3 = "熱海の貸別荘に夫婦で泊まりました。景色がよかったです。夜が少し騒がしかった。全体的には楽しめました。良い体験ができました。";
const wrap3Issues = sanensouDraftIssues({
  text: wrap3,
  lang: "ja",
  keywords: ["景色・夜景がよかった"],
  companion: "夫婦",
  concern: "夜が少し騒がしかった",
  rating: 3,
});
check("全体的には after a concern fails at star 3", wrap3Issues.includes("cancel:全体的には"));

const relax = "熱海の貸別荘に友達と泊まりました。景色がよかったです。静かな環境で、またこの場所でリラックスしたい。";
const relaxIssues = sanensouDraftIssues({
  text: relax,
  lang: "ja",
  keywords: ["景色・夜景がよかった"],
  companion: "友達",
  concern: "",
  rating: 5,
});
check("star5 soft allows またこの場所で…したい", !relaxIssues.includes("revisit"));
check("star5 soft allows quiet when view KW selected", !relaxIssues.includes("extra:quiet"));
const relaxLow = sanensouDraftIssues({
  text: relax,
  lang: "ja",
  keywords: ["景色・夜景がよかった"],
  companion: "友達",
  concern: "",
  rating: 1,
});
check("star1 still flags revisit", relaxLow.includes("revisit"));
check("star1 still flags quiet without quiet KW in blob", relaxLow.includes("extra:quiet"));

const factual = sanensouFallbackDraft({ lang: "ja", keywords: [], companion: "家族", concern: "" });
check("empty low-star fallback is factual", factual === "熱海の貸別荘、山縁荘に家族で泊まりました。");
check("factual fallback passes the checker", sanensouReviewOk(factual, "ja", [], "家族", "", 1));
const concernFallback = sanensouFallbackDraft({ lang: "ja", keywords: [], companion: "家族", concern: "岩風呂がぬるかった" });
check("concern fallback passes", sanensouReviewOk(concernFallback, "ja", [], "家族", "岩風呂がぬるかった", 1));
const viewFallback = sanensouFallbackDraft({ lang: "ja", keywords: ["景色・夜景がよかった"], companion: "友達", concern: "" });
check("view fallback passes", sanensouReviewOk(viewFallback, "ja", ["景色・夜景がよかった"], "友達", "", 5));

const kept = "熱海の貸別荘に家族と泊まりました。岩風呂がぬるかった。";
check(
  "short star1 concern draft passes",
  sanensouReviewOk(kept, "ja", [], "家族", "岩風呂がぬるかった", 1)
);

const page = readFileSync(join(root, "src/app/[storeId]/page.tsx"), "utf8");
const stores = readFileSync(join(root, "src/config/stores.ts"), "utf8");
const actions = readFileSync(join(root, "src/app/actions.ts"), "utf8");
const sanensou = stores.slice(stores.indexOf('"sanensou": {'), stores.indexOf("// マスターテンプレート"));
check("sanensou rating default is 5", /rating:\s*\{[^}]*default:\s*5/.test(sanensou));
check("sanensou direct contact starts off", sanensou.includes("directContact") && /lineUrl:\s*""/.test(sanensou));
check("page offers a skip-to-Google link", page.includes("とばしてGoogleで書く"));
check("page renames the draft button", page.includes("下書きを作る"));
check("page primary result CTA copies and opens Google", page.includes("コピーしてGoogleマップを開く") && page.includes("handleCopyAndOpenGoogle"));
check("page result steps explain paste on Google", page.includes("1. コピー → 2. Googleで星を選ぶ → 3. 入力欄を長押しして貼り付け"));
check(
  "page greets POP visitors with purpose copy",
  page.includes("口コミの下書きをつくるページです") &&
    page.includes("当てはまるものを選ぶと文章ができます。コピーしてGoogleに貼るだけです。")
);
check(
  "keywords label carries multi-select hint once",
  sanensou.includes("良かったポイント（複数選択OK）") && !sanensou.includes("当てはまるものをいくつでも選べます")
);
check("villa labels drop emoji and use lodging copy", sanensou.includes('rating: { ja: "評価"') && sanensou.includes("どなたと泊まりましたか？") && sanensou.includes('gender: { ja: "ご本人"'));
check("villa section titles use dark readable color", page.includes('text-[#052424]"'));
check("page has the optional concern field", page.includes("気になった点（任意）") && page.includes("Anything that could be better (optional)"));
check("villa google opens after copy in one action", page.includes("handleCopyAndOpenGoogle") && page.includes("disabled={!copied}"));
check("other stores still require keywords before generate", page.includes("storeConfig.features.keywords.enabled && keywords.length === 0"));
check("actions still has the other-store rating line", actions.includes("星5なのでポジティブに（大袈裟すぎない）"));
check("actions still has the other-store complaint line", actions.includes("小さな不満を入れても良い"));
check("sanensou policy helper is what the prompt uses", actions.includes("sanensouJaPolicyLines(rating, concern, keywords)"));

// --- Soft regression locks (do not re-clamp star-5 voice when fixing low-star Hard) ---
check("soft lock: no sanensou temperature 0.3", !/isSanensou\s*\?\s*0\.[0-5]\b/.test(actions));
check("soft lock: no 水増ししない short-force for sanensou", !actions.includes("入力された点だけで足りる短さ"));
check(
  "soft lock: soft path uses same 普通の人間 system as other stores",
  actions.includes("あなたは普通の人間です。Googleマップに短い口コミを書いています。決まった型や構造はありません。自分らしく、自由に書いてください。")
);
check(
  "soft lock: soft JA uses Mimosa-shaped genre line",
  actions.includes("業態は貸別荘での宿泊。温泉やバー・飲み屋とは書かない")
);
check("soft lock: logo uses /rb/ path for maplabo proxy", /logoPath:\s*"\/rb\/sanensou-logo\.png"/.test(sanensou));
check("ageBand feature enabled for sanensou", /ageBand:\s*\{\s*enabled:\s*true/.test(sanensou));
check("ageBand label is clean optional", sanensou.includes("年代（任意）") && !sanensou.includes("口コミには出ません"));
check("ageBand has no AI-ish helper copy", !page.includes("文章の雰囲気合わせ用です") && !page.includes("口コミには出ません"));
check("ageBand toggle allows deselecting (optional)", page.includes("onValueChange={(value) => setAgeBand(value)}"));
check("page shows concern only when rating <= 3", page.includes("isVilla && rating <= 3"));
check("page clears concern on star >= 4", page.includes("if (star >= 4) setConcern(\"\")"));
check("page passes ageBand only for sanensou", page.includes('storeId === "sanensou" ? ageBand : ""'));
check("actions Soft JA forbids writing age in body", actions.includes("年齢・○代・歳は本文に絶対書かない"));
check("actions uses samplePersonaVoice for sanensou", actions.includes("samplePersonaVoice(gender, ageBand, rating)"));
check("actions passes sampled ending/symbol/focus lines", actions.includes("・文末: ${sanensouVoice.endingJa}") && actions.includes("・切り口: ${sanensouVoice.focusAngleJa}"));

// --- Persona voice sampler distribution & guard checks ---
function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

{
  const rng = seededRng(42);
  const f40 = Array.from({ length: 400 }, () => samplePersonaVoice("女性", "40代", 5, rng));
  check("40s female never picks casual_colloquial", f40.every((v) => v.endingRegister !== "casual_colloquial"));
  check("40s female emoji is always <= 1", f40.every((v) => v.emojiCount <= 1));
  check("40s female has variation between polite and soft_plain", f40.some((v) => v.endingRegister === "polite") && f40.some((v) => v.endingRegister === "soft_plain"));
  check("40s female disables particle omission", f40.every((v) => v.allowParticleOmission === false));

  const f20 = Array.from({ length: 400 }, () => samplePersonaVoice("女性", "20代", 5, rng));
  check("20s female can pick casual_colloquial", f20.some((v) => v.endingRegister === "casual_colloquial"));
  check("20s female emoji average > 40s female", f20.reduce((s, v) => s + v.emojiCount, 0) > f40.reduce((s, v) => s + v.emojiCount, 0));

  const m50 = Array.from({ length: 400 }, () => samplePersonaVoice("男性", "50代以上", 5, rng));
  check("50+ male never picks casual_colloquial", m50.every((v) => v.endingRegister !== "casual_colloquial"));
  check("50+ male is mostly emoji 0", m50.filter((v) => v.emojiCount === 0).length > 340);

  const low = Array.from({ length: 100 }, () => samplePersonaVoice("女性", "20代", 2, rng));
  check("low rating forces 0 emoji even for 20s female", low.every((v) => v.emojiCount === 0));
  check("low rating avoids casual_colloquial", low.every((v) => v.endingRegister === "polite" || v.endingRegister === "crisp_plain"));
}
const policySrc = readFileSync(join(root, "src/lib/sanensouPolicy.ts"), "utf8");
check("policy rejects age in draft text", policySrc.includes("age-mentioned"));

check(
  "policy: age in body fails",
  sanensouReviewOk("熱海の貸別荘に40代夫婦で泊まりました。景色がよかった。", "ja", ["景色・夜景がよかった"], "夫婦", "", 5) === false
);
check(
  "policy: age-free body still passes",
  sanensouReviewOk("熱海の貸別荘に泊まりました。景色がよかった。また行きたいです。", "ja", ["景色・夜景がよかった"], "夫婦", "", 5)
);

const softHuman = "熱海の貸別荘に夫婦で泊まりました。景色と夜景がとてもよかったです。また来たいです。";
check(
  "soft lock: star5 couple + view + また来たい passes",
  sanensouReviewOk(softHuman, "ja", ["景色・夜景がよかった"], "夫婦", "", 5)
);
const softQuietKw = "熱海の貸別荘に家族で泊まりました。山の上が静かで落ち着いて過ごせて、高台からの眺めもよかった。";
check(
  "soft lock: star5 quiet KW allows 静か and 高台",
  sanensouReviewOk(softQuietKw, "ja", ["山の上が静かで落ち着いていた", "景色・夜景がよかった"], "家族", "", 5)
);
const hardLowPraise = "熱海の貸別荘に泊まりました。最高でした。";
check(
  "hard lock: star1 invented 最高 fails",
  sanensouReviewOk(hardLowPraise, "ja", [], "家族", "", 1) === false
);
check(
  "hard lock: unselected fireworks still fail at star5",
  sanensouReviewOk("熱海の貸別荘に泊まりました。花火が見えました。", "ja", ["景色・夜景がよかった"], "家族", "", 5) === false
);

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all sanensou policy checks passed");
