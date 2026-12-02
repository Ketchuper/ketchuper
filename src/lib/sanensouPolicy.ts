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

export function sanensouJaPolicyLines(rating: number, concern: string): string {
  const c = concern.trim();
  return [
    `・星は${rating}。文章の調子はこの星に合わせる。`,
    "・客が入力していない賛辞・不満・「また泊まりたい」「また来る」「おすすめ」は足さない。",
    c
      ? `・気になった点は次の原文の意味を残す。やわらげて「少し気になった程度」にしない。褒め言葉で打ち消さない。\n${c}`
      : "・気になった点は空。不満を創作しない。",
  ].join("\n");
}

export function sanensouEnPolicyLines(rating: number, concern: string): string {
  const c = concern.trim();
  return [
    `Match the tone to ${rating} star(s).`,
    "Do not add praise, complaints, or closings such as \"would come back\" or \"highly recommend\" unless the guest wrote that.",
    c
      ? `The guest wrote this concern. Keep its meaning. Do not soften it and do not cancel it with praise:\n${c}`
      : "The guest did not write a concern. Do not invent one.",
  ].join("\n");
}

export function concernWasSoftened(concern: string, draft: string): boolean {
  if (concern.includes("ぬる") && /少し気になった程度/.test(draft) && !/ぬる/.test(draft)) return true;
  return false;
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
  concern = ""
): boolean {
  if (!text) return false;
  const ja = lang === "ja";
  if (ja) {
    if (!text.includes("熱海の貸別荘")) return false;
  } else if (!/private villa in atami/i.test(text)) {
    return false;
  }

  const fireworksOn = keywords.includes("花火を宿から見られた");
  const hasFireworks = /花火|firework/i.test(text);
  if (fireworksOn) {
    if (!hasFireworks) return false;
    if (/必ず花火|いつも花火|毎晩|毎回花火|花火が必ず|always visible|every night|fireworks are always/i.test(text)) return false;
  } else if (hasFireworks && !guestMentioned(concern, /花火|firework/i)) {
    return false;
  }

  if (/温泉|露天|飲み放題|飲み|ダーツ|カラオケ|ハシゴ酒|接客|スタッフ|フロント|料理|食事|朝食|夕食|レストラン|駅ちか|駅近|徒歩|料金|無料|円|¥|3℃|３℃|3度|サウナ|送迎|プール|整体|古着|居酒屋|バー/.test(text)) return false;
  if (/男性|女性/.test(text)) return false;
  if (companion === "一人" && /一人と|ひとりと|with solo/i.test(text)) return false;
  if (companion === "夫婦" && /夫婦と|with (a )?couple/i.test(text)) return false;
  if (/恋人、夫婦|夫婦、恋人/.test(text)) return false;
  if (/夕日|夕陽|sunset|東側/i.test(text)) return false;

  const sunriseOn = keywords.includes("朝日が見えた");
  const hasSunrise = /朝日|朝陽|\bsunrise\b/i.test(text);
  if (sunriseOn) {
    if (!hasSunrise) return false;
    if (/毎朝|毎日|通年|必ず朝|every morning|every day|year-round|always rises/i.test(text)) return false;
  } else if (hasSunrise && !guestMentioned(concern, /朝日|朝陽|\bsunrise\b/i)) {
    return false;
  }
  if (!ja) {
    if (/\bonsen\b|hot spring|\bbar\b|all-you-can-drink|\bdarts\b|\bkaraoke\b|bar hop|\bstaff\b|front desk|reception desk|\bmeals?\b|breakfast|dinner|walking distance|for free|free of charge|\bprice\b|¥|\$\d|3\s*°?\s*c|3 degrees/i.test(text)) return false;
    if (/\b(male|female|man|woman|men|women)\b/i.test(text)) return false;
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
    if (themes[kw] && !themes[kw].test(text)) return false;
  }

  if (!keywords.includes("岩風呂がよかった") && /岩風呂|rock bath/i.test(text) && !guestMentioned(concern, /岩風呂|rock bath/i)) return false;
  if (!keywords.includes("デッキでBBQを楽しめた") && /デッキ|\bBBQ\b|\bdeck\b|barbecue/i.test(text) && !guestMentioned(concern, /デッキ|\bBBQ\b|\bdeck\b|barbecue/i)) return false;

  const tail = text.trim().replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/gu, "");
  if (!/[。！？.!?」』）)]$/.test(tail)) return false;
  return true;
}
