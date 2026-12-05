// レビュー生成パラメータ（リサーチベース）

export interface ReviewGenerationParams {
  // 基本パラメータ
  length: number;                // 文字数（60〜150）
  tension: number;               // テンション（1〜5）
  emojiCount: number;            // 絵文字の数（0〜3）
  
  // リサーチベースパラメータ
  emotionWordRatio: number;      // 感情語の割合（0.03〜0.15）
  intensifierFrequency: number;  // 強調表現の頻度（0.1〜0.7）
  gratitudeLevel: number;        // 感謝表現レベル（0.2〜0.9）
  
  // AI検出回避パラメータ
  particleOmission: number;      // 助詞省略率（0.15〜0.25）
  commaStyle: string;            // 読点スタイル
  
  // 構造パラメータ
  narrativePattern: string;      // ナラティブパターン
  includeTime: boolean;          // 時間情報を含むか
  timeContext: string;           // 時間的文脈
  includeSpatial: boolean;       // 空間ワード挿入
  spatialWord: string;           // 空間ワード
  
  // 文体パラメータ
  stylePattern: string;          // 文体パターン
  staffMentionRate: number;      // スタッフ言及率（0.9）
  
  // 店名配置
  storeNamePosition: string;     // 店名の位置（beginning/middle/end/none）
  openingPattern: string;        // 冒頭パターン
}

/**
 * 性別・星評価に基づいてランダムパラメータを生成
 */
export function generateRandomParams(
  gender: string,
  rating: number,
  hasStaff: boolean,
  options?: { matchTensionToRating?: boolean }
): ReviewGenerationParams {
  // 基本パラメータ（性別による）
  const isFemale = gender === "女性";
  
  // 星評価によるテンション調整。山縁荘だけ星の値に合わせ、低い星を3以上に底上げしない。
  const baseTension = rating; // 星5なら5、星4なら4
  const matched = Math.max(1, Math.min(5, baseTension));
  const tensionRange = options?.matchTensionToRating
    ? { min: matched, max: matched }
    : isFemale 
    ? { min: Math.max(3, baseTension), max: 5 }
    : { min: Math.max(1, baseTension - 1), max: Math.min(3, baseTension) };
  
  const tension = randomInRange(tensionRange.min, tensionRange.max);
  
  // 文字数（極端な長短を混ぜる）
  const lengthOptions = [60, 70, 80, 90, 100, 120, 150];
  const length = lengthOptions[Math.floor(Math.random() * lengthOptions.length)];
  
  // 絵文字
  const emojiCount = isFemale 
    ? randomInRange(1, 3)
    : randomInRange(0, 1);
  
  // リサーチベースパラメータ
  const emotionWordRatio = isFemale
    ? randomFloat(0.08, 0.15)  // 女性: 8〜15%
    : randomFloat(0.03, 0.07); // 男性: 3〜7%
  
  const intensifierFrequency = isFemale
    ? randomFloat(0.4, 0.7)    // 女性: 高頻度
    : randomFloat(0.1, 0.3);   // 男性: 低頻度
  
  const gratitudeLevel = isFemale
    ? randomFloat(0.6, 0.9)    // 女性: 感謝多め
    : randomFloat(0.2, 0.5);   // 男性: 感謝少なめ
  
  // AI検出回避
  const particleOmission = randomFloat(0.15, 0.25); // 15〜25%
  
  const commaStyles = ["minimal", "standard", "chaotic", "none"];
  const commaStyle = commaStyles[Math.floor(Math.random() * commaStyles.length)];
  
  // ナラティブパターン（Small Stories）
  const narrativePatterns = [
    "の帰りに",
    "と行った",
    "の締めに",
    "で立ち寄った",
    "に行ってきた",
    "を訪れた"
  ];
  const narrativePattern = narrativePatterns[Math.floor(Math.random() * narrativePatterns.length)];
  
  // 時間情報（20%の確率）
  const includeTime = Math.random() < 0.2;
  const timeContext = includeTime ? generateTimeContext() : "";
  
  // 空間ワード（デフォルトOFF、将来的にON/OFF可能）
  const includeSpatial = false; // デフォルトOFF
  const spatialWords = ["店内", "カウンター", "入り口", "奥の方", "テーブル席"];
  const spatialWord = spatialWords[Math.floor(Math.random() * spatialWords.length)];
  
  // 文体パターン
  const stylePatterns = [
    "simple",      // 「〜だった。〜できた。」
    "satisfied",   // 「〜で良かった！〜も楽しめた」
    "evaluative",  // 「〜が印象的。〜なのも良い」
    "recommend",   // 「〜行った。〜だった。おすすめ」
    "narrative"    // エピソード重視
  ];
  const stylePattern = stylePatterns[Math.floor(Math.random() * stylePatterns.length)];
  
  // スタッフ言及率
  const staffMentionRate = hasStaff ? 0.9 : 0;
  
  // 店名の位置をランダム化
  const storeNamePositions = ["beginning", "middle", "end", "none"];
  const storeNameWeights = [0.3, 0.3, 0.3, 0.1]; // 30%, 30%, 30%, 10%
  const storeNamePosition = weightedRandom(storeNamePositions, storeNameWeights);
  
  // 冒頭パターンをランダム化（「友達に誘われて」に偏らないよう多めに）
  const openingPatterns = [
    "行った",
    "行ってきた",
    "訪れた",
    "立ち寄った",
    "飲みに行った",
    "遊びに行った",
    "飲んでみた",
    "寄った",
    "はしごした"
  ];
  const openingPattern = openingPatterns[Math.floor(Math.random() * openingPatterns.length)];
  
  return {
    length,
    tension,
    emojiCount,
    emotionWordRatio,
    intensifierFrequency,
    gratitudeLevel,
    particleOmission,
    commaStyle,
    narrativePattern,
    includeTime,
    timeContext,
    includeSpatial,
    spatialWord,
    stylePattern,
    staffMentionRate,
    storeNamePosition,
    openingPattern
  };
}

/**
 * 重み付きランダム選択
 */
function weightedRandom(items: string[], weights: number[]): string {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let random = Math.random() * totalWeight;
  
  for (let i = 0; i < items.length; i++) {
    random -= weights[i];
    if (random <= 0) {
      return items[i];
    }
  }
  
  return items[0];
}

/**
 * 時間的文脈を生成
 */
function generateTimeContext(): string {
  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay();
  
  const dayNames = ["日曜", "月曜", "火曜", "水曜", "木曜", "金曜", "土曜"];
  const dayName = dayNames[day];
  
  // 営業時間: 21時〜27時（翌朝3時）
  const isBusinessHours = hour >= 21 || hour <= 3;
  
  if (!isBusinessHours) {
    // 営業時間外ならランダムな曜日を使う
    return `${dayNames[Math.floor(Math.random() * 7)]}の夜に`;
  }
  
  // 営業時間内なら実際の曜日を使う
  if (hour >= 21) {
    return `${dayName}の夜に`;
  } else {
    // 深夜〜早朝（0〜3時）
    return `${dayNames[(day - 1 + 7) % 7]}の深夜に`; // 前日扱い
  }
}

export type EndingRegister = "polite" | "soft_plain" | "crisp_plain" | "casual_colloquial";

export interface PersonaVoiceSample {
  endingRegister: EndingRegister;
  endingJa: string;
  endingEn: string;
  emojiCount: number;
  exclamationJa: string;
  exclamationEn: string;
  focusAngleJa: string;
  focusAngleEn: string;
  length: number;
  allowParticleOmission: boolean;
}

const ENDING_DESCRIPTIONS: Record<EndingRegister, { ja: string; en: string }> = {
  polite: {
    ja: "普通のです・ます調で文末をきちんと閉じる（過剰な敬語「〜でございます」「誠に」は使わない）",
    en: "polite, well-formed sentences without overly stiff phrasing",
  },
  soft_plain: {
    ja: "やわらかい常体（〜だった、〜よかったな、など自然体。若者スラングは使わない）",
    en: "warm casual phrasing, relaxed and natural",
  },
  crisp_plain: {
    ja: "簡潔な常体（〜だった。良かった。また来たい、など短めに言い切る）",
    en: "concise, straightforward sentences",
  },
  casual_colloquial: {
    ja: "自然な話し言葉（〜だった、〜楽しかった、など軽め。マジで・エモい等のネットスラングは使わない）",
    en: "light conversational tone without forced slang",
  },
};

function weightedPick<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[0];
}

function pickOne<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)] ?? items[0];
}

/**
 * 年代×性別×星評価から、人間らしい揺らぎを持つ文体パラメータを1回分抽選する。
 * 年齢そのものは本文に出さず、語尾・記号・切り口・長さの確率分布だけをずらす。
 */
export function samplePersonaVoice(
  gender: string,
  ageBand: string,
  rating: number,
  rng: () => number = Math.random
): PersonaVoiceSample {
  const isFemale = gender === "女性";
  const normalizedAge =
    ageBand === "20代" || ageBand === "30代" || ageBand === "40代" || ageBand === "50代以上"
      ? ageBand
      : "30代";

  // 低評価（星1〜3）は年代差を弱め、事実を落ち着いて書く方向に寄せる
  if (rating <= 3) {
    const endingRegister = weightedPick<EndingRegister>(
      ["polite", "crisp_plain"],
      isFemale ? [0.85, 0.15] : [0.6, 0.4],
      rng
    );
    return {
      endingRegister,
      endingJa: ENDING_DESCRIPTIONS[endingRegister].ja,
      endingEn: ENDING_DESCRIPTIONS[endingRegister].en,
      emojiCount: 0,
      exclamationJa: "感嘆符（！）は使わない",
      exclamationEn: "no exclamation marks",
      focusAngleJa: "事実を落ち着いて簡潔に書く",
      focusAngleEn: "state what happened calmly and plainly",
      length: pickOne(isFemale ? [70, 85, 100] : [60, 75, 90], rng),
      allowParticleOmission: false,
    };
  }

  let endingRegister: EndingRegister;
  let emojiCount: number;
  let exclamationJa: string;
  let exclamationEn: string;
  let focusAngleJa: string;
  let focusAngleEn: string;
  let length: number;
  let allowParticleOmission: boolean;

  if (normalizedAge === "20代" && isFemale) {
    endingRegister = weightedPick<EndingRegister>(
      ["casual_colloquial", "soft_plain", "polite"],
      [0.4, 0.35, 0.25],
      rng
    );
    emojiCount = weightedPick([0, 1, 2], [0.15, 0.5, 0.35], rng);
    exclamationJa = rating === 5 ? "感嘆符（！）は1〜2回までOK" : "感嘆符（！）は多くても1回";
    exclamationEn = rating === 5 ? "1 exclamation mark is fine" : "0-1 exclamation mark";
    focusAngleJa = pickOne(
      [
        "その場の楽しさや雰囲気の良さを素直に書く",
        "同行者との楽しい時間の流れに触れる",
        "景色や空間の良さを軽やかに書く",
      ],
      rng
    );
    focusAngleEn = "focus on the fun vibe and time spent together";
    length = pickOne([80, 100, 120, 140], rng);
    allowParticleOmission = endingRegister !== "polite";
  } else if (normalizedAge === "20代" && !isFemale) {
    endingRegister = weightedPick<EndingRegister>(
      ["crisp_plain", "soft_plain", "polite"],
      [0.5, 0.3, 0.2],
      rng
    );
    emojiCount = weightedPick([0, 1], [0.7, 0.3], rng);
    exclamationJa = "感嘆符（！）は0〜1回まで";
    exclamationEn = "at most 1 exclamation mark";
    focusAngleJa = pickOne(
      [
        "簡潔に良かった点をまとめる",
        "盛りすぎず自然体で感想を書く",
        "雰囲気や過ごしやすさをさらっと書く",
      ],
      rng
    );
    focusAngleEn = "keep it brief and natural without overhyping";
    length = pickOne([60, 75, 90, 105], rng);
    allowParticleOmission = endingRegister !== "polite";
  } else if (normalizedAge === "30代" && isFemale) {
    endingRegister = weightedPick<EndingRegister>(
      ["polite", "soft_plain", "casual_colloquial"],
      [0.55, 0.35, 0.1],
      rng
    );
    emojiCount = weightedPick([0, 1, 2], [0.35, 0.5, 0.15], rng);
    exclamationJa = "感嘆符（！）は控えめに（0〜1回）";
    exclamationEn = "keep exclamation marks light (0-1)";
    focusAngleJa = pickOne(
      [
        "自然体で、情景や心地よさに少し触れる",
        "同行者との過ごしやすさを素直に書く",
        "子どもっぽくせず等身大の感想で書く",
      ],
      rng
    );
    focusAngleEn = "natural adult tone with a touch of scenery and comfort";
    length = pickOne([85, 100, 120, 140], rng);
    allowParticleOmission = endingRegister !== "polite";
  } else if (normalizedAge === "30代" && !isFemale) {
    endingRegister = weightedPick<EndingRegister>(
      ["polite", "crisp_plain", "soft_plain"],
      [0.45, 0.45, 0.1],
      rng
    );
    emojiCount = weightedPick([0, 1], [0.8, 0.2], rng);
    exclamationJa = "感嘆符（！）は基本使わない";
    exclamationEn = "avoid exclamation marks";
    focusAngleJa = pickOne(
      [
        "事実ベースで落ち着いて書く",
        "良かったポイントを整理して一言おすすめで締める",
        "大げさにせず率直な感想を書く",
      ],
      rng
    );
    focusAngleEn = "calm, factual review with a brief closing";
    length = pickOne([65, 80, 95, 110], rng);
    allowParticleOmission = endingRegister === "crisp_plain";
  } else if (normalizedAge === "40代" && isFemale) {
    endingRegister = weightedPick<EndingRegister>(["polite", "soft_plain"], [0.8, 0.2], rng);
    emojiCount = weightedPick([0, 1], [0.6, 0.4], rng);
    exclamationJa = "感嘆符（！）は控えめ（基本使わない）";
    exclamationEn = "avoid exclamation marks";
    focusAngleJa = pickOne(
      [
        "気兼ねなく落ち着いて過ごせた点に触れる",
        "穏やかな満足感や居心地の良さを書く",
        "景色や空間の心地よさを落ち着いた言葉で書く",
      ],
      rng
    );
    focusAngleEn = "settled adult voice focusing on comfort and ease";
    length = pickOne([90, 110, 125, 140], rng);
    allowParticleOmission = false;
  } else if (normalizedAge === "40代" && !isFemale) {
    endingRegister = weightedPick<EndingRegister>(["polite", "crisp_plain"], [0.6, 0.4], rng);
    emojiCount = weightedPick([0, 1], [0.9, 0.1], rng);
    exclamationJa = "感嘆符（！）は使わない";
    exclamationEn = "no exclamation marks";
    focusAngleJa = pickOne(
      [
        "簡潔に事実と所感をまとめる",
        "大げさに褒めず落ち着いて評価する",
        "過ごしやすさや静かさを端的に書く",
      ],
      rng
    );
    focusAngleEn = "concise, practical, understated adult tone";
    length = pickOne([65, 80, 95, 110], rng);
    allowParticleOmission = false;
  } else if (normalizedAge === "50代以上" && isFemale) {
    endingRegister = weightedPick<EndingRegister>(["polite", "soft_plain"], [0.95, 0.05], rng);
    emojiCount = weightedPick([0, 1], [0.8, 0.2], rng);
    exclamationJa = "感嘆符（！）は使わない";
    exclamationEn = "no exclamation marks";
    focusAngleJa = pickOne(
      [
        "落ち着いた余韻と穏やかな感謝が伝わるように書く",
        "気兼ねなくくつろげた時間を丁寧に書く",
        "静かな環境や眺めの良さを穏やかに書く",
      ],
      rng
    );
    focusAngleEn = "calm, gracious mature adult voice";
    length = pickOne([95, 110, 130, 145], rng);
    allowParticleOmission = false;
  } else {
    // 50代以上・男性
    endingRegister = weightedPick<EndingRegister>(["polite", "crisp_plain"], [0.75, 0.25], rng);
    emojiCount = weightedPick([0, 1], [0.95, 0.05], rng);
    exclamationJa = "感嘆符（！）は使わない";
    exclamationEn = "no exclamation marks";
    focusAngleJa = pickOne(
      [
        "事実中心で端正にまとめる",
        "飾らない言葉で静かに良かったと締める",
        "落ち着いて過ごせた点を簡潔に書く",
      ],
      rng
    );
    focusAngleEn = "composed, factual, understated mature adult voice";
    length = pickOne([70, 85, 100, 115], rng);
    allowParticleOmission = false;
  }

  if (rating === 4) {
    emojiCount = Math.min(emojiCount, 1);
  }

  return {
    endingRegister,
    endingJa: ENDING_DESCRIPTIONS[endingRegister].ja,
    endingEn: ENDING_DESCRIPTIONS[endingRegister].en,
    emojiCount,
    exclamationJa,
    exclamationEn,
    focusAngleJa,
    focusAngleEn,
    length,
    allowParticleOmission,
  };
}

/**
 * ヘルパー関数
 */
function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}
