export type DirectContactConfig = {
  enabled: boolean;
  lineUrl: string;
};

export function directContactVisible(contact?: DirectContactConfig | null): boolean {
  return Boolean(contact?.enabled && contact.lineUrl.trim());
}

export function sanensouCanDraft(rating: number): boolean {
  return rating >= 1 && rating <= 5;
}

export function guestMentioned(concern: string, pattern: RegExp): boolean {
  if (!concern.trim()) return false;
  const flags = pattern.flags.replace(/g/g, "");
  return new RegExp(pattern.source, flags).test(concern);
}

export function buildDirectContactMessage(input: {
  rating: number;
  concern: string;
  keywords: string[];
  draft: string;
}): string {
  const lines = [
    `星: ${input.rating}`,
    `気になった点: ${input.concern.trim() || "（なし）"}`,
    `良かった点: ${input.keywords.length ? input.keywords.join("、") : "（なし）"}`,
  ];
  if (input.draft.trim()) lines.push(`下書き:\n${input.draft.trim()}`);
  return lines.join("\n");
}

/** LINE公式の oaMessage URL は本文をパスに載せる。それ以外は text クエリ。 */
export function buildDirectContactUrl(lineUrl: string, message: string): string {
  const trimmed = lineUrl.trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    if (u.hostname === "line.me" && u.pathname.includes("/oaMessage/")) {
      const base = trimmed.split("?")[0].replace(/\/$/, "");
      return `${base}/?${encodeURIComponent(message)}`;
    }
  } catch {
    return "";
  }
  const sep = trimmed.includes("?") ? "&" : "?";
  return `${trimmed}${sep}text=${encodeURIComponent(message)}`;
}

export function sanensouJaPolicyLines(rating: number, concern: string, keywords: string[] = []): string {
  const c = concern.trim();
  const allowed = [
    "見出し「熱海の貸別荘」",
    "熱海への旅行・観光",
    "同行者",
    keywords.length ? `選んだ良かった点（${keywords.join("、")}）だけ` : "良かった点は無し",
    c ? "下の気になった点" : "気になった点は無し",
  ].join("、");
  return [
    `・星は${rating}。文章の調子はこの星に合わせる。`,
    `・書いてよいのは次だけ: ${allowed}。`,
    "・Wi-Fi、駐車場、星空、自然、静けさ、高台、食事、スタッフ、チェックインは、上の入力に無ければ書かない。",
    "・客が入力していない賛辞・不満・「また泊まりたい」「また訪れたい」「また来る」「おすすめ」は足さない。",
    "・「少し」「ちょっと」は客の原文にあるときだけ。",
    "・「その点を除けば」「全体的には良い」「気になる点は特にありません」は書かない。",
    rating <= 2 && keywords.length === 0 ? "・星が低い。満足・魅力・快適・素晴らしい・良い体験・良かった、は書かない。短くてよい。" : "",
    c
      ? `・気になった点は次の原文の意味を残す。やわらげて「少し気になった程度」にしない。褒め言葉で打ち消さない。\n${c}`
      : "・気になった点は空。不満を創作しない。",
  ].filter(Boolean).join("\n");
}

export function sanensouEnPolicyLines(rating: number, concern: string, keywords: string[] = []): string {
  const c = concern.trim();
  const allowed = keywords.length ? keywords.join(", ") : "no positive points";
  return [
    `Match the tone to ${rating} star(s).`,
    `Allowed content only: the place label "private villa in Atami", a sightseeing stay in Atami, who they stayed with, these positives (${allowed}), and the concern below if any.`,
    "Do not add Wi-Fi, parking, a starry sky, nature, quietness, a hillside, meals, staff, check-in, or a wish to return unless that exact idea is in the guest input.",
    "Do not add praise, complaints, or closings such as \"would come back\" or \"highly recommend\" unless the guest wrote that.",
    "Do not add \"a bit\" or \"slightly\" unless the guest wrote that.",
    "Do not cancel a concern with \"otherwise it was good\".",
    rating <= 2 && keywords.length === 0 ? "Low stars and no positives: no praise. A short draft is fine." : "",
    c
      ? `The guest wrote this concern. Keep its meaning. Do not soften it and do not cancel it with praise:\n${c}`
      : "The guest did not write a concern. Do not invent one.",
  ].filter(Boolean).join("\n");
}

export function concernWasSoftened(concern: string, draft: string): boolean {
  if (concern.includes("ぬる") && /少し気になった程度/.test(draft) && !/ぬる/.test(draft)) return true;
  const blob = concern;
  if (!blob.includes("少し") && draft.includes("少し")) return true;
  if (!blob.includes("ちょっと") && draft.includes("ちょっと")) return true;
  return false;
}

export type SanensouDraftInput = {
  text: string;
  lang: "ja" | "en";
  keywords: string[];
  companion: string;
  concern?: string;
  rating?: number;
};

function inputBlob(concern: string, keywords: string[]): string {
  return `${concern}\n${keywords.join("\n")}`;
}

function absent(text: string, blob: string, term: string): boolean {
  return text.includes(term) && !blob.includes(term);
}

/** 再生成が使う不合格理由。空なら通す。 */
export function sanensouDraftIssues(input: SanensouDraftInput): string[] {
  const text = input.text || "";
  const lang = input.lang;
  const keywords = input.keywords || [];
  const companion = input.companion || "";
  const concern = input.concern || "";
  const rating = input.rating ?? 0;
  const issues: string[] = [];
  const blob = inputBlob(concern, keywords);
  const ja = lang === "ja";

  if (!text) {
    issues.push("empty");
    return issues;
  }
  if (ja) {
    if (!text.includes("熱海の貸別荘")) issues.push("heading");
  } else if (!/private villa in atami/i.test(text)) issues.push("heading");

  const fireworksOn = keywords.includes("花火を宿から見られた");
  const hasFireworks = /花火|firework/i.test(text);
  if (fireworksOn) {
    if (!hasFireworks) issues.push("fireworks-missing");
    if (/必ず花火|いつも花火|毎晩|毎回花火|花火が必ず|always visible|every night|fireworks are always/i.test(text)) {
      issues.push("fireworks-always");
    }
  } else if (hasFireworks && !guestMentioned(concern, /花火|firework/i)) {
    issues.push("fireworks-unselected");
  }

  if (/温泉|露天|飲み放題|飲み|ダーツ|カラオケ|ハシゴ酒|接客|スタッフ|フロント|料理|食事|朝食|夕食|レストラン|駅ちか|駅近|徒歩|料金|無料|円|¥|3℃|３℃|3度|サウナ|送迎|プール|整体|古着|居酒屋|バー/.test(text)) {
    issues.push("forbidden");
  }
  if (/男性|女性/.test(text)) issues.push("gender");
  if (companion === "一人" && /一人と|ひとりと|with solo/i.test(text)) issues.push("solo-with");
  if (companion === "夫婦" && /夫婦と|with (a )?couple/i.test(text)) issues.push("couple-with");
  if (/恋人、夫婦|夫婦、恋人/.test(text)) issues.push("couple-listed-with-partner");
  if (/夕日|夕陽|sunset|東側/i.test(text)) issues.push("sunset-or-direction");

  const sunriseOn = keywords.includes("朝日が見えた");
  const hasSunrise = /朝日|朝陽|\bsunrise\b/i.test(text);
  if (sunriseOn) {
    if (!hasSunrise) issues.push("sunrise-missing");
    if (/毎朝|毎日|通年|必ず朝|every morning|every day|year-round|always rises/i.test(text)) issues.push("sunrise-always");
  } else if (hasSunrise && !guestMentioned(concern, /朝日|朝陽|\bsunrise\b/i)) {
    issues.push("sunrise-unselected");
  }
  if (!ja) {
    if (/\bonsen\b|hot spring|\bbar\b|all-you-can-drink|\bdarts\b|\bkaraoke\b|bar hop|\bstaff\b|front desk|reception desk|\bmeals?\b|breakfast|dinner|walking distance|for free|free of charge|\bprice\b|¥|\$\d|3\s*°?\s*c|3 degrees/i.test(text)) {
      issues.push("forbidden-en");
    }
    if (/\b(male|female|man|woman|men|women)\b/i.test(text)) issues.push("gender-en");
  }

  const themes: Record<string, RegExp> = {
    "景色・夜景がよかった": /景色|夜景|眺め|眺望|\bviews?\b|night\s*views?/i,
    "貸切一軒家で気がねなく過ごせた": /貸切|一軒家|気がね|気兼ね|丸ごと|whole house|to ourselves|entire house|private house/i,
    "岩風呂がよかった": /岩風呂|rock bath/i,
    "朝日が見えた": /朝日|朝陽|\bsunrise\b/i,
    "デッキでBBQを楽しめた": /デッキ|\bBBQ\b|\bdeck\b|barbecue/i,
    "花火を宿から見られた": /花火|firework/i,
    "山の上が静かで落ち着いていた": /静か|落ち着|閑静|quiet|calm|peaceful/i,
  };
  for (const kw of keywords) {
    if (themes[kw] && !themes[kw].test(text)) issues.push(`missing:${kw}`);
  }
  if (!keywords.includes("岩風呂がよかった") && /岩風呂|rock bath/i.test(text) && !guestMentioned(concern, /岩風呂|rock bath/i)) {
    issues.push("unselected:岩風呂");
  }
  if (!keywords.includes("デッキでBBQを楽しめた") && /デッキ|\bBBQ\b|\bdeck\b|barbecue/i.test(text) && !guestMentioned(concern, /デッキ|\bBBQ\b|\bdeck\b|barbecue/i)) {
    issues.push("unselected:BBQ");
  }

  const invented: [RegExp, string][] = [
    [/wi-?fi|ワイファイ/i, "amenity:wifi"],
    [/駐車場/, "amenity:parking"],
    [/星空/, "extra:starry-sky"],
    [/自然/, "extra:nature"],
    [/高台/, "extra:hill"],
    [/静か|落ち着|閑静/, "extra:quiet"],
    [/セルフチェックイン|チェックイン/, "amenity:checkin"],
  ];
  for (const [re, code] of invented) {
    if (re.test(text) && !guestMentioned(blob, re)) issues.push(code);
  }

  if (/また訪れ|また泊|また来|また行|リピート/.test(text) && !guestMentioned(blob, /また訪れ|また泊|また来|また行|リピート/)) {
    issues.push("revisit");
  }
  if (/come back|coming back|visit again|highly recommend/i.test(text) && !guestMentioned(blob, /come back|coming back|visit again|highly recommend/i)) {
    issues.push("revisit");
  }

  const cancelTerms = ["その点を除けば", "それを除けば", "全体的には良い", "全体的に満足", "全体的に良い", "気になる点は特にありません", "気になる点は特にない"];
  for (const term of cancelTerms) {
    if (absent(text, blob, term)) issues.push(`cancel:${term}`);
  }

  if (rating >= 1 && rating <= 2) {
    const praise = ["満足", "魅力", "快適", "素晴", "最高", "素敵", "良い体験", "よい体験", "良かった", "よかった", "助か"];
    for (const term of praise) {
      if (absent(text, blob, term)) issues.push(`praise:${term}`);
    }
  }

  if (!blob.includes("少し") && text.includes("少し")) issues.push("softened:少し");
  if (!blob.includes("ちょっと") && text.includes("ちょっと")) issues.push("softened:ちょっと");

  if (concern.trim()) {
    const parts = concern.trim().split(/[がはをにのともで、。！？\s]/).filter((p) => p.length >= 2);
    for (const part of parts) {
      const stem = part.replace(/かった$/, "");
      const key = (stem.length >= 2 ? stem : part).slice(0, 4);
      if (!text.includes(part) && !(key.length >= 2 && text.includes(key))) issues.push(`concern-missing:${part}`);
    }
  }

  const tail = text.trim().replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/gu, "");
  if (!/[。！？.!?」』）)]$/.test(tail)) issues.push("truncated");
  return issues;
}

/**
 * sanensou 専用。選ばれた良かった点があるときだけ、その項目を必須にする。
 * 気になった点に含まれる語は「未選択の創作」として落とさない。
 */
export function sanensouReviewOk(
  text: string,
  lang: "ja" | "en",
  keywords: string[],
  companion: string,
  concern = "",
  rating = 0
): boolean {
  return sanensouDraftIssues({ text, lang, keywords, companion, concern, rating }).length === 0;
}
