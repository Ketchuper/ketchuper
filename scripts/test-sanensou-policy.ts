import { readFileSync } from "fs";
import { join } from "path";
import { generateRandomParams } from "../src/lib/reviewParams";
import {
  buildDirectContactMessage,
  buildDirectContactUrl,
  concernWasSoftened,
  directContactVisible,
  sanensouCanDraft,
  sanensouEnPolicyLines,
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
check("star 5 english policy invents no concern", en5.includes("Do not invent one"));
check("english policy has no would-come-back instruction as a requirement to add it", en5.includes("would come back") && en5.includes("unless the guest wrote"));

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

const page = readFileSync(join(root, "src/app/[storeId]/page.tsx"), "utf8");
const stores = readFileSync(join(root, "src/config/stores.ts"), "utf8");
const actions = readFileSync(join(root, "src/app/actions.ts"), "utf8");
const sanensou = stores.slice(stores.indexOf('"sanensou": {'), stores.indexOf("// マスターテンプレート"));
check("sanensou rating default is 0", /rating:\s*\{[^}]*default:\s*0/.test(sanensou));
check("sanensou direct contact starts off", sanensou.includes("directContact") && /lineUrl:\s*""/.test(sanensou));
check("page offers a skip-to-Google link", page.includes("とばしてGoogleで書く"));
check("page renames the draft button", page.includes("下書きを作る"));
check("page has the optional concern field", page.includes("気になった点（任意）") && page.includes("Anything that could be better (optional)"));
check("villa google is not gated on copy", page.includes("disabled={isVilla ? false : !copied}"));
check("other stores still require keywords before generate", page.includes("storeConfig.features.keywords.enabled && keywords.length === 0"));
check("actions still has the other-store rating line", actions.includes("星5なのでポジティブに（大袈裟すぎない）"));
check("actions still has the other-store complaint line", actions.includes("小さな不満を入れても良い"));
check("sanensou policy helper is what the prompt uses", actions.includes("sanensouJaPolicyLines(rating, concern)"));

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all sanensou policy checks passed");
