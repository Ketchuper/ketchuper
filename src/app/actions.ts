"use server";

import OpenAI from "openai";
import { generateRandomParams, ReviewGenerationParams } from "@/lib/reviewParams";
import { guestMentioned, sanensouEnPolicyLines, sanensouFallbackDraft, sanensouJaPolicyLines, sanensouReviewOk, sanensouSoftVoiceAllowed } from "@/lib/sanensouPolicy";

// 環境変数からAPIキーを安全に読み込む
const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
  console.error("❌ OPENAI_API_KEY が設定されていません");
  throw new Error("API key is not configured. Please contact the administrator.");
}

console.log("✅ OpenAI API Key loaded");

const openai = new OpenAI({
  apiKey: apiKey,
});

// シンプルなレート制限（メモリベース）
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

// クリーンアップ
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitMap.entries()) {
    if (now > value.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}, 60000);

function checkSimpleRateLimit(identifier: string): { success: boolean; waitSeconds: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);
  
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(identifier, { count: 1, resetTime: now + 60000 });
    return { success: true, waitSeconds: 0 };
  }
  
  // 1分間に6回まで（やり直し・言語切替を考慮）
  if (entry.count >= 6) {
    const waitSeconds = Math.ceil((entry.resetTime - now) / 1000);
    return { success: false, waitSeconds };
  }
  
  entry.count++;
  return { success: true, waitSeconds: 0 };
}

/** 推しスタッフ欄が人名として使ってよいか判定。フレーズや記号の場合は false */
function isLikelyStaffName(value: string): boolean {
  const s = value.trim();
  if (!s) return false;
  // 記号が含まれる → 人名でない（例: みんな素敵！）
  if (/[！？!?]/.test(s)) return false;
  // 長すぎる → フレーズの可能性が高い
  if (s.length > 10) return false;
  // 人名でなさそうなフレーズ（含む）
  const notNamePatterns = [
    "みんな", "素敵", "最高", "覚えて", "誰でも", "全員", "みなさん", "みな",
    "スタッフ全員", "みんなで", "とか", "忘れた", "いない", "特になし", "なし"
  ];
  for (const p of notNamePatterns) {
    if (s.includes(p)) return false;
  }
  return true;
}

/**
 * kinmaq-yokodai 専用: 生成文に必須要素があり、禁止要素が無いか検査する。
 * visitType=症状の期間 / companion=おすすめ相手。
 */
function kinmaqReviewOk(
  text: string,
  lang: "ja" | "en",
  keywords: string[],
  visitType: string,
  companion: string
): boolean {
  if (!text) return false;
  const ja = lang === "ja";
  // 禁止
  if (/国家資格|完治|治った|再発しない|保険|整骨院|接骨院|病院|医師|どこへ行っても|どこに行っても|cured|insurance|hospital|seikotsu|nowhere else|nationally|licensed|certified/i.test(text)) return false;
  if (/円|¥|価格|料金/.test(text)) return false;
  // 洋光台 + 整体
  if (ja) {
    if (!text.includes("洋光台") || !text.includes("整体")) return false;
  } else if (!/yokodai/i.test(text)) {
    return false;
  }
  // 期間
  const dur: Record<string, RegExp> = {
    "今日から": /今日|すぐ|早め|最近|気づ|today|recent|just started|noticed/i,
    "1週間前から": /1週間|一週間|週間|week/i,
    "何ヶ月も前から": /何ヶ月|数ヶ月|ヶ月|months?/i,
    "何年も前から": /何年|数年|年間|長年|years?/i,
  };
  if (dur[visitType] && !dur[visitType].test(text)) return false;
  // おすすめ
  if (!/おすすめ|オススメ|recommend|suggest/i.test(text)) return false;
  const rec: Record<string, RegExp> = {
    "長い不調で相談したい人": /長く続く|長引|長い不調|慢性|lingering|long[- ]?lasting/i,
    "原因から整えたい人": /原因|cause|root/i,
    "初めての整体選びに悩んでいる人": /初めて|はじめて|first/i,
    "もっと元気に日々を過ごしたい人": /元気|energetic|energy|day to day/i,
  };
  if (rec[companion] && !rec[companion].test(text)) return false;
  // 未選択の固有テーマを足さない
  if (!keywords.includes("理学療法士の施術") && /理学療法士|\bPT\b|physical therap/i.test(text)) return false;
  if (!keywords.includes("筋膜整体") && /筋膜|fascia/i.test(text)) return false;
  if (!keywords.includes("肩こり・腰痛の相談") && /肩|腰|首|shoulder|lower back|neck/i.test(text)) return false;
  // 選択テーマが入っているか
  const themes: Record<string, RegExp> = {
    "洋光台駅前": /駅|Yokodai Station|near Yokodai/i,
    "理学療法士の施術": /理学療法|PT|physical therap/i,
    "筋膜整体": /筋膜|fascia/i,
    "肩こり・腰痛の相談": /肩|腰|shoulder|back/i,
    "姿勢・動きの相談": /姿勢|動き|posture|movement/i,
    "長く続く不調の相談": /長引|長く|慢性|ずっと|気になって|不調|lingering|long[- ]?last|discomfort/i,
  };
  for (const kw of keywords) {
    if (themes[kw] && !themes[kw].test(text)) return false;
  }
  // 途中切れ
  const tail = text.trim().replace(/[\s\p{Extended_Pictographic}\uFE0F]+$/gu, "");
  if (!/[。！？.!?」』）)]$/.test(tail)) return false;
  return true;
}

export async function generateReview(
  keywords: string[], 
  staffName: string, 
  rating: number,
  companion: string = "友達",
  gender: string = "男性",
  visitType: string = "地元",
  language: string = "ja",
  clientId: string = "default", // クライアント側から送られる一意のID
  storeId: string = "barvel-koza", // 店舗ID（デフォルトはBARVEL）
  concern: string = "",
  ageBand: string = ""
) {
  // 店舗によって文脈を変更
  const isCebuOcto = storeId === "cebuocto";
  const isBarReplica = storeId === "bar-replica";
  const isBarvelHonten = storeId === "barvel";
  const isMimosaKoza = storeId === "mimosa-koza";
  const isKinmaqYokodai = storeId === "kinmaq-yokodai";
  const isSanensou = storeId === "sanensou";
  if (isSanensou && rating <= 2 && keywords.length === 0 && !concern.trim()) {
    return sanensouFallbackDraft({
      lang: language === "en" ? "en" : "ja",
      keywords,
      companion,
      concern,
    });
  }
  const storeName = isCebuOcto
    ? "CEBUOCTO"
    : isBarReplica
      ? "BAR REPLICA"
      : isBarvelHonten
        ? "BARVEL"
        : isMimosaKoza
          ? "MIMO$A KOZA"
          : isKinmaqYokodai
            ? "Next整体KINMAQ 横浜洋光台駅前院"
            : isSanensou
            ? "山縁荘"
            : "BARVEL KOZA";
  const storeContext = isCebuOcto
    ? "セブ島"
    : isBarReplica
      ? "名護・みどり街"
      : isBarvelHonten
        ? "沖縄（本店）"
        : isMimosaKoza
          ? "沖縄市・コザ"
          : isKinmaqYokodai
            ? "横浜・洋光台"
            : isSanensou
            ? "熱海"
            : "沖縄コザ";
  // レート制限チェック（クライアントIDベース）
  const rateLimitResult = checkSimpleRateLimit(clientId);

  if (!rateLimitResult.success) {
    console.warn(`⚠️ Rate limit exceeded for client: ${clientId}`);
    throw new Error(
      language === "ja"
        ? `リクエストが多すぎます。${rateLimitResult.waitSeconds}秒後に再試行してください。`
        : `Too many requests. Please try again in ${rateLimitResult.waitSeconds} seconds.`
    );
  }

  console.log(`✅ Rate limit OK for client: ${clientId}`);

  // 推しスタッフ欄が人名でない場合（例: みんな素敵！）はスタッフ名として使わない
  const effectiveStaffName = isLikelyStaffName(staffName) ? staffName.trim() : "";
  const hasStaff = Boolean(effectiveStaffName);
  const params = generateRandomParams(
    gender,
    rating,
    hasStaff,
    isSanensou ? { matchTensionToRating: true } : undefined
  );
  if (isSanensou) {
    const sanensouFemale = gender === "女性";
    if (rating <= 3) params.emojiCount = 0;
    else if (rating === 4) params.emojiCount = Math.min(params.emojiCount, 1);
    // 年齢帯は本文に出さない。口調だけ合わせる（40代以降は若者口調・絵文字を抑える）
    if (ageBand === "40代" || ageBand === "50代以上") {
      params.emojiCount = Math.min(params.emojiCount, sanensouFemale ? 1 : 0);
      params.intensifierFrequency = Math.min(params.intensifierFrequency, sanensouFemale ? 0.35 : 0.2);
      params.emotionWordRatio = Math.min(params.emotionWordRatio, sanensouFemale ? 0.1 : 0.05);
    } else if (ageBand === "30代") {
      params.emojiCount = Math.min(params.emojiCount, sanensouFemale ? 2 : 1);
      params.intensifierFrequency = Math.min(params.intensifierFrequency, sanensouFemale ? 0.5 : 0.25);
    }
  }

  console.log(`🎲 Generated params:`, params);

  // スタッフ名を「推し」として扱う（人名でない入力は「スタッフ」にフォールバック）
  const staffMention = effectiveStaffName ? `${effectiveStaffName}さん` : "スタッフ";
  const mentionStaff = hasStaff && Math.random() < params.staffMentionRate;
  
  // キーワードの自動言い換え用のバリエーション定義
  const keywordVariations: Record<string, string[]> = {
    // BARVEL KOZA用
    "ダーツ・ビリヤード無料": [
      "ダーツとビリヤードが無料",
      "ダーツもビリヤードもタダ",
      "ゲームが遊び放題",
      "ダーツとビリヤードが0円",
      "無料でダーツとビリヤード",
      "ダーツやビリヤードで遊べる"
    ],
    "時間無制限飲み放題": [
      "時間制限なしの飲み放題",
      "飲み放題が時間無制限",
      "時間を気にせず飲める",
      "定額で朝まで飲める",
      "時間制限ない飲み放題"
    ],
    "出入り自由・ハシゴ酒": [
      "出入り自由",
      "リストバンドで出入りできる",
      "ハシゴ酒に便利",
      "自由に出入りできる",
      "出入り自由なシステム"
    ],
    "スタッフ最高": [
      "スタッフが良い",
      "スタッフが親切",
      "スタッフのノリが良い",
      "スタッフと話せて楽しい",
      "接客が良い"
    ],
    // BARVEL 本店用（カラオケ・ビリヤードなし）
    "ダーツ・カラオケ無料": [
      "ダーツとカラオケが無料",
      "ダーツもカラオケもタダ",
      "ゲームとカラオケが遊び放題",
      "ダーツとカラオケが0円",
      "無料でダーツとカラオケ",
      "ダーツやカラオケで遊べる"
    ],

    // CEBUOCTO用（V0デザインの良かったポイントに対応）
    "海がキレイ": ["海が透き通っていてキレイ", "透明度が高い海", "エメラルドグリーンの海", "海が本当に綺麗"],
    "スタッフが親切": ["スタッフが親切で安心", "日本人スタッフが丁寧", "スタッフの対応が良かった", "気さくで話しやすい"],
    "写真・動画が最高": ["写真をたくさん撮ってくれた", "動画も撮影してくれた", "思い出が残る写真", "プロっぽい写真"],
    "安心・安全": ["安全管理がしっかり", "安心して楽しめた", "安全第一で案内", "丁寧な説明で安心"],
    "大興奮": ["めちゃくちゃ楽しかった", "最高に盛り上がった", "テンション上がった", "一生忘れない体験"],
    "シュノーケル": ["シュノーケリングが楽しかった", "海中が綺麗だった", "魚がたくさん見えた", "シュノーケルが気持ち良かった"],
    "イルカに会えた": ["イルカに会えて感激", "野生のイルカが見れた", "イルカと泳げた", "イルカが近くに来た"],
    "ウミガメに会えた": ["ウミガメに会えた", "ウミガメと泳いだ", "ウミガメが目の前を", "亀に会えてラッキー"],
    "景色が絶景": ["景色が絶景だった", "眺めが最高", "空と海が綺麗", "パノラマがすごい"],
    "コスパ良い": ["コスパが良い", "料金の割に充実", "お得なプラン", "価格相応以上"],
    "食事が美味しい": ["ランチが美味しかった", "ご飯も美味しい", "食事付きで満足", "地元の味が楽しめた"],
    "一生の思い出": ["一生の思い出になった", "忘れられない体験", "また来たい", "家族にも勧めたい"],

    // BAR REPLICA用（バイブ選択）
    "お酒が美味しい": ["お酒が美味しかった", "ドリンクの種類が豊富", "お酒が良かった", "飲み物が気に入った"],
    "音楽・雰囲気が最高": ["音楽と雰囲気が最高", "BGMが良かった", "雰囲気が良かった", "リクエストで曲が流せて楽しい"],
    "スタッフが面白い": ["スタッフが面白かった", "スタッフのノリが良い", "接客が楽しい", "スタッフと話して盛り上がった"],
    "朝まで遊べる": ["朝まで遊べた", "時間を気にせず楽しめた", "遅くまで営業で助かった", "朝までいられた"],
    // MIMO$A KOZA（古着×音楽・コザ）— 2026-11-07 keyword revision
    "コザ・沖縄市エリアで寄りやすい": [
      "コザ周りで立ち寄りやすかった",
      "沖縄市諸見里で寄りやすかった",
      "沖縄市エリアで寄りやすい立地",
      "諸見里でフラッと入れた",
      "コザの流れで寄れた",
    ],
    "アーティストTやUS古着が豊富": [
      "アーティストTが充実してた",
      "USの古着がしっかり揃ってる",
      "企業ロゴのコラボTが面白い",
      "お酒ブランドのコラボTが見つかった",
      "バンドTやアーティストTを掘れた",
    ],
    "メンズもレディースも楽しめる": [
      "メンズもレディースも見応えある",
      "男女どちらも楽しめる",
      "ユニセックスで遊べる物もある",
      "彼と彼女どっちも満足",
      "メンズラインナップもレディースも良い",
    ],
    "店内の音楽と空気感が良かった": [
      "流れてる音楽がセンス良かった",
      "店内の音楽と空気感が好き",
      "音楽が店の顔になってる",
      "居心地のいい空気感",
      "音楽と古着の相性が良い",
    ],
    "スタッフの接客・コーディネート提案": [
      "スタッフの着こなし参考になった",
      "サイズ感を相談できて助かった",
      "コーデ提案が的確",
      "接客が丁寧で話しやすい",
      "スタイリングのアドバイスが嬉しかった",
    ],
    "DJ・LIVEイベントが楽しめた": [
      "DJの日に行けて楽しかった",
      "LIVEイベントが熱かった",
      "古着を見ながらLIVEも楽しめた",
      "音楽好きが集まってて楽しい",
      "イベントの日の空気が最高",
    ],

    // Next整体KINMAQ 横浜洋光台駅前院
    "洋光台駅前": [
      "洋光台駅前で通いやすかった",
      "洋光台駅の近くで助かった",
      "駅前にあるのが便利だった",
      "洋光台駅前の立地が良い",
      "駅ちかで寄りやすかった",
    ],
    "理学療法士の施術": [
      "理学療法士の施術で安心できた",
      "国家資格の理学療法士にみてもらえた",
      "理学療法士の説明と施術が丁寧だった",
      "理学療法士ならではの視点が頼もしい",
      "PTの施術で納得感があった",
    ],
    "筋膜整体": [
      "筋膜整体が自分に合ってた",
      "筋膜へのアプローチが印象に残った",
      "筋膜を意識した施術で身体が軽く感じた",
      "筋膜整体の考え方が分かりやすかった",
      "筋膜から整える施術だった",
    ],
    "肩こり・腰痛の相談": [
      "肩こりと腰痛の相談ができた",
      "首肩と腰の悩みをみてもらえた",
      "肩こり腰痛の相談先として頼れた",
      "肩と腰の不調を丁寧に見てもらえた",
      "肩こりや腰痛の相談がしやすかった",
    ],
    "姿勢・動きの相談": [
      "姿勢や動きの相談ができた",
      "姿勢のクセをみてもらえた",
      "動き方のアドバイスが役立った",
      "姿勢と動作の視点で説明してもらえた",
      "姿勢の相談ができて良かった",
    ],
    "長く続く不調の相談": [
      "長く続く不調を相談できた",
      "長引く身体の悩みをみてもらえた",
      "慢性的な不調の相談ができた",
      "ずっと気になってた不調を話せた",
      "長引く不調でも相談しやすかった",
    ],

    // 山縁荘（熱海の貸別荘・宿泊）
    "景色・夜景がよかった": [
      "景色がよかった",
      "夜景がきれいだった",
      "海や街の眺めがよかった",
      "山の上からの景色がよかった",
      "夜の景色がよかった",
    ],
    "貸切一軒家で気がねなく過ごせた": [
      "貸切の一軒家で気がねなく過ごせた",
      "一軒家を貸切で使えた",
      "貸切なので気がねなかった",
      "一軒家を丸ごと使えた",
      "気がねなく一軒家で過ごせた",
    ],
    "岩風呂がよかった": [
      "岩風呂がよかった",
      "岩風呂からの眺めがよかった",
      "岩風呂が広くてのんびりできた",
      "岩風呂でくつろげた",
      "岩風呂の時間がよかった",
    ],
    "デッキでBBQを楽しめた": [
      "デッキでBBQを楽しめた",
      "デッキでBBQをした",
      "デッキに出てBBQができた",
      "自分たちでデッキのBBQをした",
      "夜のデッキでBBQができた",
    ],
    "花火を宿から見られた": [
      "この日は宿から花火が見えた",
      "リビングから花火が見えた",
      "テラスから花火を見られた",
      "部屋から花火が見えた",
      "この滞在では宿から花火が見えた",
    ],
    "山の上が静かで落ち着いていた": [
      "山の上が静かだった",
      "高台が静かで落ち着いた",
      "周りが静かで落ち着いて過ごせた",
      "山の上の静けさがよかった",
      "静かな場所で落ち着いた",
    ],
  };

  // 英語版の設定
  if (language === "en") {
    const companionEn: Record<string, string> = {
      "友達": "friends",
      "同僚": "coworkers",
      "恋人": "partner",
      "一人": "solo",
      "家族": "family",
      "夫婦": "couple",
    };
    
    const genderEn = gender === "女性" ? "female" : "male";
    const visitTypeEn = visitType === "観光" ? "tourist" : "local";
    const companionText = companionEn[companion] || "friends";

    // kinmaq-yokodai: visitType=症状の期間 / companion=おすすめ相手（同伴ではない）
    const kinmaqDurationEn: Record<string, string> = {
      "今日から": "the discomfort started recently (around today)",
      "1週間前から": "the discomfort had been going on for about a week",
      "何ヶ月も前から": "the discomfort had lasted for several months",
      "何年も前から": "the discomfort had lasted for years",
    };
    const kinmaqRecommendEn: Record<string, string> = {
      "長い不調で相談したい人": "people who want to consult about lingering discomfort",
      "原因から整えたい人": "people who want to look at the cause, not just the sore spot",
      "初めての整体選びに悩んでいる人": "people who are unsure about choosing a seitai clinic for the first time",
      "もっと元気に日々を過ごしたい人": "people who want to feel more energetic day to day",
    };
    
    const keywordContextsEn: Record<string, string> = {
      "ダーツ・ビリヤード無料": "Emphasize that darts, pool, and karaoke are ALL FREE and unlimited. Mention how incredible the value is",
      "ダーツ・カラオケ無料": "Emphasize that darts and karaoke are ALL FREE and unlimited. Mention how incredible the value is",
      "時間無制限飲み放題": "Highlight the UNLIMITED time all-you-can-drink system. No rush, stay until morning for a flat rate",
      "出入り自由・ハシゴ酒": "Mention the wristband system that lets you leave and come back. Perfect for bar hopping",
      "スタッフ最高": "Emphasize how fun and friendly the staff are. Great vibes, easy to talk to, never feel alone",
      "コザ・沖縄市エリアで寄りやすい":
        "Mention it was easy to stop by around Koza / Okinawa City (Moromizato is OK to name)",
      "アーティストTやUS古着が豊富":
        "Highlight artist tees and US vintage, including fun corporate or beer/liquor brand collab tees",
      "メンズもレディースも楽しめる":
        "Note both menswear and womenswear (or unisex) felt worth browsing",
      "店内の音楽と空気感が良かった":
        "Emphasize the music and overall vibe of the shop",
      "スタッフの接客・コーディネート提案":
        "Mention helpful staff: fit, sizing, or outfit suggestions",
      "DJ・LIVEイベントが楽しめた":
        "Mention enjoying a DJ or live event at the shop; music lovers gather here",
      "洋光台駅前":
        "Mention the convenient location near Yokodai Station. Use Yokodai",
      "理学療法士の施術":
        "Emphasize care from licensed physical therapists — clear explanation and skilled hands-on work",
      "筋膜整体":
        "Highlight fascia-focused seitai / bodywork approach (no medical cure claims)",
      "肩こり・腰痛の相談":
        "Mention consulting about stiff shoulders and/or lower back discomfort",
      "姿勢・動きの相談":
        "Mention help with posture or movement habits",
      "長く続く不調の相談":
        "Mention consulting about lingering / long-lasting bodily discomfort (no guaranteed cure)",
      "景色・夜景がよかった":
        "Mention the views and/or night views of Atami town, the sea, or the mountains. Use the word view or night view. Do not mention fireworks unless that point was selected",
      "貸切一軒家で気がねなく過ごせた":
        "Emphasize having the whole house to yourselves (one group only). Use 'whole house' or 'to ourselves'",
      "岩風呂がよかった":
        "Mention the rock bath. Use the words 'rock bath'. You may mention the view from the bath, how roomy it felt, or that it was relaxing. It is NOT a hot spring. Do not limit it to being private",
      "デッキでBBQを楽しめた":
        "Mention BBQ on the deck. Use 'BBQ' or 'deck'. Guests bring food; the villa does not serve meals",
      "花火を宿から見られた":
        "Mention that fireworks were visible from the villa on THIS stay only. Use the word fireworks. Never say they are always visible",
      "山の上が静かで落ち着いていた":
        "Mention it was quiet or calm up in the mountains. Use 'quiet' or 'calm'. Do not claim a temperature difference",
    };
    
    const selectedContextsEn = keywords
      .map(kw => keywordContextsEn[kw])
      .filter(Boolean)
      .join(". ");
    
    const staffMentionEn = effectiveStaffName ? effectiveStaffName : "the staff";
    const storeLocationEn = isCebuOcto
      ? "Cebu, Philippines"
      : isBarReplica
        ? "Nago, Okinawa"
        : isBarvelHonten
          ? "Okinawa (main store)"
          : isMimosaKoza
            ? "Okinawa City (Koza area), Okinawa"
            : isKinmaqYokodai
              ? "Yokodai, Isogo, Yokohama"
              : isSanensou
              ? "Kamitaga, Atami, Shizuoka"
              : "Koza, Okinawa";

    const selectedLive = isMimosaKoza && keywords.includes("DJ・LIVEイベントが楽しめた");
    const reviewAngle = isKinmaqYokodai
      ? `You're a ${genderEn} adult who visited ${storeName} in ${storeLocationEn}. You're writing a Google Maps review about a seitai / bodywork clinic visit. Calm, grateful tone — NOT a bar, restaurant, or hospital.`
      : isMimosaKoza
      ? `You're a ${genderEn} shopper in your 20s-40s who visited ${storeName} in ${storeLocationEn}. You're writing a Google Maps review — excited about vintage fashion and the shop's music-driven atmosphere. This is a vintage clothing store that also hosts DJ & live events — not a party bar.`
      : isSanensou
      ? `You're a guest who stayed at ${storeName} (San en sou) in ${storeLocationEn}. You're writing a calm Google Maps review about a lodging stay at a private rental villa. This is not a bar, restaurant, clinic, or hot spring. Do not mention the guest's gender.`
      : `You're a ${genderEn} customer in your 20s-30s who visited ${storeName} in ${storeLocationEn}. You're writing a Google Maps review with a fun, slightly tipsy vibe.`;

    const kinmaqForbidUnselected = [
      !keywords.includes("理学療法士の施術") ? "Do NOT say physical therapist, PT, or licensed therapist" : null,
      !keywords.includes("筋膜整体") ? "Do NOT say fascia" : null,
      !keywords.includes("肩こり・腰痛の相談") ? "Do NOT say stiff shoulders, lower back, or shoulder/back pain" : null,
      !keywords.includes("姿勢・動きの相談") ? "Do NOT say posture or movement issues" : null,
      !keywords.includes("洋光台駅前") ? "Do NOT emphasize station-front convenience beyond naming Yokodai" : null,
    ].filter(Boolean).join("; ");
    const strictRulesEn = isKinmaqYokodai
      ? `【STRICT RULES】
1. **Write a COMPLETE review that ends properly**
2. **Length: 130-200 characters**
3. **Calm, authentic clinic-customer tone** (not tipsy, not party)
4. **Past tense**
5. **Use 0-1 emoji** (optional; no alcohol emojis)
6. **Always include Yokodai and seitai (or bodywork clinic)**
7. **Cover EVERY selected bullet** at least once (paraphrase OK)
8. **Mention ONLY selected bullets.** Unselected bans: ${kinmaqForbidUnselected || "none"}
9. **FORBIDDEN:** cured/healed/guaranteed results, insurance coverage, hospital/doctor claims, price numbers, comparing other clinics, calling it a seikotsu-in (整骨院), bar/drinks/darts/karaoke
10. **Do not invent hours or closed days**
11. **State the duration of discomfort explicitly once** using clear words (e.g. "for years", "for months", "for about a week", "since recently"), without naming a body part (neck/shoulder/back) unless that bullet was selected; never say "licensed", "certified" or "nationally licensed" (credentials are unverified)
12. **End with ONE soft recommendation sentence** for the given audience (e.g. "I'd recommend it to people who…")
${hasStaff ? `13. **You may thank ${staffMentionEn} lightly**` : "13. **Do not invent staff names**"}`
      : isMimosaKoza
      ? `【STRICT RULES】
1. **Write a COMPLETE review that ends properly** (Never cut off mid-sentence!!!)
2. **Length: 110-170 characters** (Short but complete with a closing statement)
3. **Warm, authentic tone** — like a real customer who loves clothes and music
4. **NO formal AI language** - Sound like a real person
5. **Past tense**
6. **Use 1-2 emojis naturally** 🎵👕✨ (no alcohol emojis)
7. **End with a positive closing** about belonging ("music lovers gather here", "want to drop by again") — do NOT invent facts like "lots of regulars" or "events every week"
8. **NEVER** mention all-you-can-drink, darts, pool, karaoke, bar hopping, or wristbands. Do NOT call the place a bar or drinking spot.
9. **Drinks:** ${selectedLive ? "Because a DJ/live event was selected, you may mention a drink once lightly (e.g. with a drink in hand). Do not make drinking the main point." : "Do NOT mention drinks or drinking. Beer/liquor brand collab tees as product names are OK if that bullet was selected."}
10. **Cover EVERY bullet** you selected under "What you enjoyed" — each must appear at least once (paraphrase OK; do not skip any).
${hasStaff ? `11. **Thank or shout out ${staffMentionEn}** for help or vibe (keep it natural)` : ""}`
      : isSanensou && sanensouSoftVoiceAllowed(rating)
      ? `【STRICT RULES】
1. **Write a COMPLETE review** like other stores — natural Google Maps English
2. **Length: about 100-160 characters. Past tense. ${ageBand === "40代" || ageBand === "50代以上" ? "0 emoji preferred" : "0-1 emoji"}**
3. **You stayed at a private villa in Atami.** Include "private villa in Atami" once. Cover the selected points
4. **${companion === "一人" ? "Stayed on my own" : companion === "夫婦" ? "Stayed as a couple" : companion === "恋人" ? "Stayed with my partner" : `Stayed with ${companionText}`}**
5. **Genre guard (one line, same role as Mimosa's "not a bar"):** this is a villa stay, not a hot spring and not a bar
6. **Tone:** ${
          ageBand === "50代以上"
            ? "calm mature adult voice; avoid youthful slang"
            : ageBand === "40代"
              ? "settled adult voice; not chatty teen tone"
              : ageBand === "30代"
                ? "natural adult; keep youthful slang light"
                : ageBand === "20代"
                  ? "casual 20s OK but do not overdo it"
                  : "natural adult voice"
        }
7. **Never write age, age band, or "in my 40s" etc. Tone-only.**
8. **End with a light closing** ("Coming back!", "Highly recommend!")`
      : isSanensou
      ? `【STRICT RULES】
1. **Write a COMPLETE review that ends properly** (Never cut off mid-sentence!!!)
2. **Keep it short. Do not pad with amenities the guest did not mention**
3. **Calm lodging-guest tone** (not tipsy, not a party)
4. **Past tense**
5. **Use 0-1 emoji** (no alcohol emojis)
6. **Include the words "private villa in Atami" once. Any capitalization is fine**
7. **${keywords.length ? "Cover EVERY selected point at least once." : "No positive points were selected. Do not invent positives."}**
8. **Do NOT mention fireworks, sunrise, rock bath, or BBQ unless selected or written in the concern**
9. **FORBIDDEN:** onsen / hot spring, drinks, bar, staff, front desk, meals, walking distance to the station, prices, "fireworks are always visible", "3 degrees cooler", sunset, compass directions
10. **Fireworks:** ${keywords.includes("花火を宿から見られた") ? "This stay only. Never always visible." : guestMentioned(concern, /花火|firework/i) ? "Keep only the guest concern." : "Do NOT mention fireworks."}
11. **Rock bath is not a hot spring.** ${keywords.includes("岩風呂がよかった") ? "You may mention the rock bath." : guestMentioned(concern, /岩風呂|rock bath/i) ? "Keep the rock-bath concern only." : "Do NOT mention a rock bath."}
12. **Sunrise:** ${guestMentioned(concern, /朝日|朝陽|sunrise/i) ? "Keep only what the guest wrote." : "Do NOT mention sunrise (not a survey option)."}
13. **${companion === "一人" ? "Stayed on my own. NEVER 'with solo'." : companion === "夫婦" ? "Stayed as a couple. NEVER 'with couple'." : companion === "恋人" ? "Stayed with my partner." : `Mention staying with ${companionText}.`}**
14. **Do not state gender or age/age band. Do not invent Wi-Fi, parking, starry sky, quietness, hillside, meals, or check-in unless in the guest input**
15. **Activity is a villa stay, never a bar**`
      : `【STRICT RULES】
1. **Write a COMPLETE review that ends properly** (Never cut off mid-sentence!!!)
2. **Length: 100-130 characters** (Short but complete with a closing statement)
3. **Casual, fun tone** (like "dude", "literally", "so good", "amazing")
4. **NO formal AI language** - Sound like a real excited customer
5. **Past tense** (describe what happened: "went", "had", "was")
6. **Use 2-3 emojis naturally** 🎯🍺😂✨
7. **End with a positive closing** ("Definitely coming back!" "Highly recommend!")
${hasStaff ? `8. **Mention ${staffMentionEn} like a fan** ("${staffMentionEn} was hilarious", "Can't wait to see ${staffMentionEn} again")` : ""}`;

    const goodExamplesEn = isKinmaqYokodai
      ? `${keywords.includes("筋膜整体") && keywords.includes("理学療法士の施術")
          ? `"Visited Next Seitai KINMAQ near Yokodai — fascia-focused care from a physical therapist. Clear explanation. Coming back."`
          : keywords.includes("洋光台駅前")
            ? `"Stopped by Next Seitai KINMAQ near Yokodai Station. Easy to access and a calm clinic visit. Coming back."`
            : ""}`
      : isMimosaKoza
      ? `${companionText === "friends" && keywords.includes("店内の音楽と空気感が良かった") ? `"Dropped by ${storeName} with friends in Koza — music was on point and the vintage racks are 🔥 Staff vibe matched the whole aesthetic ✨ Already wanna go back!"` : ""}`
      : isSanensou
      ? `"Private villa in Atami. Stayed at San en sou for one night."`
      : `${companionText === "friends" && keywords.includes("ダーツ・ビリヤード無料") ? `"Went with friends after hitting other bars in Koza - darts and pool are FREE!? Stayed till morning 😂 ${hasStaff ? staffMentionEn + " made it even better!" : "Staff was awesome!"} Best value ever 🎯 Definitely coming back!"` : ""}
${companionText === "solo" && keywords.includes("スタッフ最高") ? `"Stopped by solo after work and ${hasStaff ? staffMentionEn : "the staff"} kept me entertained all night! Never felt alone 🍺 Free entry/exit system is clutch for bar hopping. See you again soon! ✨"` : ""}`;

    const prompt = `${reviewAngle}

【CRITICAL】Write the ENTIRE review in ENGLISH ONLY. Do NOT use any Japanese words or characters!

【Your Experience】
- Rating: ${rating} stars
${isKinmaqYokodai
  ? `- Setting: neighborhood seitai visit in Yokodai (do NOT mention companions, local vs tourist, or vacation travel)
- How long you had been bothered: ${kinmaqDurationEn[visitType] || "not specified"} (mention once in neutral wording; do NOT claim a cure)
- Recommend to (end the review with ONE soft sentence): ${kinmaqRecommendEn[companion] || "not specified"} (do NOT bash other clinics; do NOT say "nowhere else could help")
`
  : isSanensou
  ? `- Setting: lodging stay at a private rental villa in Atami (not a bar, restaurant, clinic, or hot spring)
- Visit type: traveling / sightseeing in Atami. The form does not ask local vs travel. Never write that the guest is a local.
- Came with: ${companion === "一人" ? "solo — stayed alone; never write 'with solo'" : companion === "夫婦" ? "a couple — write 'stayed as a couple'. NEVER write 'with couple'" : companion === "恋人" ? "a partner — write 'stayed with my partner'" : companionText}
${sanensouEnPolicyLines(rating, concern, keywords)}
`
  : `- Visit type: ${visitTypeEn} (${visitTypeEn === "local" ? "You live in Okinawa" : "You're visiting Okinawa for travel"})
- Came with: ${companionText}
`}
- What you enjoyed: ${keywords.join(", ")}
${hasStaff ? `- Favorite staff: ${staffMentionEn}` : ""}

【Key Points to Emphasize】
${selectedContextsEn}

${strictRulesEn}

【Good Examples】
${goodExamplesEn}

Write ONE complete review following the rules above${isKinmaqYokodai ? " for this seitai clinic visit" : isSanensou ? " for this private villa stay in Atami. Include the words \"private villa in Atami\" once, in whatever capitalization feels natural" : ` for a **${companionText} ${visitTypeEn} visit**`}. NEVER cut off mid-sentence!!!

【SUPER IMPORTANT】
1. Write ONLY in ENGLISH - no Japanese!
2. ${isSanensou && !sanensouSoftVoiceAllowed(rating) ? "End with a complete sentence. Do not add a cheerful closing the guest did not write." : "End with a complete sentence! Use closings like \"Coming back!\", \"Highly recommend!\", \"See you soon!\" etc."}`;

    try {
      console.log(`🚀 OpenAI実行開始 (EN)`, { keywords, staffName, rating, companion, gender, visitType });
      
      const requestEn = () => openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: isKinmaqYokodai
              ? `You're a customer who visited ${storeName}, a seitai / bodywork clinic in ${storeLocationEn}. Write a short authentic Google Maps review in ENGLISH ONLY. Always mention Yokodai and seitai/bodywork. Never invent cures, insurance, prices, or bar language.`
              : isMimosaKoza
              ? `You're a shopper who visited ${storeName}, a vintage / secondhand clothing store in ${storeLocationEn}. Write a short authentic Google Maps review in ENGLISH ONLY. Never describe it as a bar.`
              : isSanensou && sanensouSoftVoiceAllowed(rating)
              ? `You're a guest who stayed at ${storeName}, a private villa in Atami. Write a short authentic Google Maps review in ENGLISH ONLY. Never describe it as a hot spring or a bar.`
              : isSanensou
              ? `You're a guest who stayed at ${storeName} (San en sou), a private rental villa in Atami. Write a short authentic Google Maps review in ENGLISH ONLY. Include "private villa in Atami" once. Never invent a hot spring, meals, staff service, prices, guaranteed fireworks, unselected fireworks/sunrise/rock bath/BBQ, or complaints the guest did not write.`
              : `You're a customer in your 20s-30s who visited ${storeName} in ${storeLocationEn}. Write a Google Maps review with a fun, friendly tone in ENGLISH ONLY.`
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.9,
        max_tokens: 500,
        top_p: 0.95,
      });
      
      let completion = await requestEn();
      let reviewText = completion.choices[0]?.message?.content || "";
      // kinmaq-yokodai のみ: 必須要素が欠けたら最大3回まで再生成
      if (isKinmaqYokodai) {
        for (let a = 0; a < 4 && !kinmaqReviewOk(reviewText, "en", keywords, visitType, companion); a++) {
          completion = await requestEn();
          reviewText = completion.choices[0]?.message?.content || reviewText;
        }
        // 資格は未確認のため、残っていたら語句を落とす
        reviewText = reviewText.replace(/\b(nationally[- ])?(licensed|certified)\s+/gi, "");
      }
    if (isSanensou && !sanensouSoftVoiceAllowed(rating)) {
      for (let a = 0; a < 4 && !sanensouReviewOk(reviewText, "en", keywords, companion, concern, rating); a++) {
        completion = await requestEn();
        reviewText = completion.choices[0]?.message?.content || reviewText;
      }
      if (!sanensouReviewOk(reviewText, "en", keywords, companion, concern, rating)) {
        reviewText = sanensouFallbackDraft({ lang: "en", keywords, companion, concern });
      }
    }
      
      if (!reviewText) {
        throw new Error("OpenAI returned empty response");
      }
      
      console.log(`✅ OpenAI生成成功 (EN):`, reviewText);
      return reviewText.trim();
      
    } catch (error: any) {
      console.error(`❌ 口コミ生成エラー (EN):`, error);
      
      if (error.message?.includes("API key") || error.message?.includes("authentication") || error.status === 401) {
        throw new Error("API authentication failed. Please contact administrator.");
      }
      
      if (error.message?.includes("quota") || error.message?.includes("limit") || error.status === 429) {
        throw new Error("API usage limit reached. Please try again later.");
      }
      
      if (error.message?.includes("network") || error.message?.includes("fetch") || error.code === "ENOTFOUND") {
        throw new Error("Network error occurred. Please check your connection.");
      }
      
      if (error.message?.includes("timeout") || error.code === "ETIMEDOUT") {
        throw new Error("Request timed out. Please try again.");
      }
      
      throw new Error("Failed to generate review. Please try again.");
    }
  }
  
  // キーワードをランダムに言い換え
  const selectedKeywordTexts = keywords.map(kw => {
    const variations = keywordVariations[kw] || [kw];
    return variations[Math.floor(Math.random() * variations.length)];
  });

  // 日本語プロンプト（パラメータ駆動型）
  const isFemale = gender === "女性";
  const isLocal = visitType === "地元";
  
  // 文体スタイルの説明
  const styleDescriptions: Record<string, string> = {
    "simple": "短く簡潔に。〜だった、〜できた、で終わる",
    "satisfied": "満足感を表現。〜で良かった、〜も楽しめた",
    "evaluative": "評価を明確に。〜が印象的、〜なのも良い",
    "recommend": "推奨スタイル。〜行った、〜だった、おすすめ",
    "narrative": "エピソード重視。具体的な体験を描写"
  };
  
  // 読点スタイルの説明
  const commaDescriptions: Record<string, string> = {
    "minimal": "ほとんど使わない",
    "standard": "文法通りに使う",
    "chaotic": "不規則な位置に打つ",
    "none": "一切使わない"
  };
  
  // 店舗固有の設定
  const storeSpecificSettings = isCebuOcto
    ? {
        storeName: "CEBUOCTO",
        locationContext: "セブ島旅行中",
        activityType: "マリンアクティビティ",
        mood: "ハイテンション、楽しかった、感謝の気持ち",
        forbiddenWords: ["スタッフ名は出さない"],
        mandatoryEmoji: ["🌊", "🚤", "✨", "📸"]
      }
    : isBarReplica
    ? {
        storeName: "BAR REPLICA",
        locationContext: "名護・みどり街",
        activityType: "飲み",
        mood: "楽しかった",
        forbiddenWords: [],
        mandatoryEmoji: []
      }
    : isMimosaKoza
    ? {
        storeName: "MIMO$A KOZA",
        locationContext: isLocal ? "沖縄在住（沖縄市・コザ周辺）" : "沖縄旅行で沖縄市・コザエリアへ来ている",
        activityType: "古着屋",
        mood: "音楽と古着が好きな人が集まる場所。また顔を出したくなる",
        forbiddenWords: [],
        mandatoryEmoji: []
      }
    : isKinmaqYokodai
    ? {
        storeName: "Next整体KINMAQ 横浜洋光台駅前院",
        locationContext: "横浜・洋光台の整体を利用した客",
        activityType: "整体",
        mood: "説明が分かりやすく、身体が少し楽になった実感",
        forbiddenWords: ["完治", "治った", "保険", "整骨院", "病院", "医師", "円", "価格", "料金"],
        mandatoryEmoji: []
      }
    : isSanensou
    ? {
        storeName: "山縁荘",
        locationContext: "熱海へ旅行・観光で来ている",
        activityType: "宿泊",
        mood: "貸別荘に泊まった感想",
        forbiddenWords: ["温泉", "飲み", "飲み放題", "バー", "ハシゴ酒", "ダーツ", "カラオケ", "接客", "スタッフ", "フロント", "料理が出る", "駅ちか", "料金", "必ず花火", "3℃涼しい"],
        mandatoryEmoji: []
      }
    : {
        storeName,
        locationContext: isLocal ? "沖縄在住" : "旅行で沖縄訪問中",
        activityType: "飲み",
        mood: "楽しかった",
        forbiddenWords: [],
        mandatoryEmoji: []
      };
  
  // 店名配置の指示を生成
  const storeNameInstructions: Record<string, string> = {
    "beginning": `冒頭で「${storeSpecificSettings.storeName}」という店名を自然に入れる`,
    "middle": `文の途中で「${storeSpecificSettings.storeName}」を自然に言及する`,
    "end": `締めの部分で「${storeSpecificSettings.storeName}」を入れる`,
    "none": "店名は入れなくても良い（自然な流れ優先）"
  };

  // kinmaq-yokodai: visitType=症状の期間 / companion=おすすめ相手（同伴ではない）
  const kinmaqDurationJa: Record<string, string> = {
    "今日から": "不調に気づいたのは今日からで、早めに相談した",
    "1週間前から": "不調が1週間ほど続いていた",
    "何ヶ月も前から": "不調が何ヶ月も続いていた",
    "何年も前から": "不調に何年も悩んでいた",
  };
  const kinmaqRecommendJa: Record<string, string> = {
    "長い不調で相談したい人": "長く続く不調を相談したい人におすすめ",
    "原因から整えたい人": "原因から整えたい人におすすめ",
    "初めての整体選びに悩んでいる人": "初めての整体選びで迷っている人におすすめ",
    "もっと元気に日々を過ごしたい人": "もっと元気に日々を過ごしたい人におすすめ",
  };
  const kinmaqDuration = kinmaqDurationJa[visitType] || "";
  const kinmaqRecommend = kinmaqRecommendJa[companion] || "";

  const sanensouTime = params.includeTime ? params.timeContext : "";
  const sanensouVisitLine =
    companion === "一人"
      ? `${sanensouTime}一人で泊まりました。`
      : companion === "夫婦"
        ? `${sanensouTime}夫婦で泊まりました。`
        : `${sanensouTime}${companion}と泊まりに行きました。`;
  const sanensouCompanionRule =
    companion === "一人"
      ? "「一人で泊まった」と書く。「一人と泊まりに行きました」「ひとりと泊まり」は禁止"
      : companion === "夫婦"
        ? "「夫婦で泊まりました」または「夫婦で泊まりに来ました」と書く。「夫婦と泊まりに行きました」は禁止。恋人と夫婦を並べない"
        : companion === "恋人"
          ? "「恋人と泊まりに行きました」と書いてよい"
          : `「${companion}と泊まりに行きました」と書いてよい`;
  const sanensouOpeningCompanion =
    companion === "一人"
      ? "一人で山縁荘に泊まった"
      : companion === "夫婦"
        ? "夫婦で山縁荘に泊まりました"
        : `${companion}と山縁荘に泊まりに行った`;
  const sanensouHintLine = keywords
    .map((kw) => {
      const hint: Record<string, string> = {
        "景色・夜景がよかった": "景色か夜景か眺め",
        "貸切一軒家で気がねなく過ごせた": "貸切か一軒家か気がね",
        "岩風呂がよかった": "岩風呂（眺め・広さ・くつろぎも可。温泉とは書かない）",
        "デッキでBBQを楽しめた": "デッキかBBQ（バーベキューとは書かない）",
        "花火を宿から見られた": "花火（この滞在で見えた、と書く）",
        "山の上が静かで落ち着いていた": "静かか落ち着",
      };
      return hint[kw] ? `${kw}→${hint[kw]}` : "";
    })
    .filter(Boolean)
    .join("、");

  const kinmaqVisitLine = isKinmaqYokodai
    ? `${params.includeTime ? params.timeContext : ""}${storeSpecificSettings.activityType}を受けに行きました。${kinmaqDuration ? `（${kinmaqDuration}）` : ""}`
    : isSanensou
    ? sanensouVisitLine
    : `${params.includeTime ? params.timeContext : ""}${companion}と${storeSpecificSettings.activityType}に行きました。`;

  const sanensouSoft = isSanensou && sanensouSoftVoiceAllowed(rating);
  const sanensouAgeTone =
    ageBand === "50代以上"
      ? "落ち着いた大人の口調。丁寧めでよい。若者言葉（んだけど／ちゃった／うっとりしちゃった）や絵文字の多用は避ける"
      : ageBand === "40代"
        ? "40代らしい落ち着いた口調。んだけど／ちゃった／しちゃいました系の若い言い回しは避ける"
        : ageBand === "30代"
          ? "自然で少し落ち着いた口調。子どもっぽい言い回しは控えめに"
          : ageBand === "20代"
            ? "20代らしいカジュアルさはあってよい。ただし盛りすぎない"
            : "自然な大人の口調";
  const personaLine = isSanensou
    ? `${isFemale ? "女性" : "男性"}で、熱海の貸別荘に泊まった客`
    : isFemale
      ? "20代後半の女性"
      : "20代後半の男性";
  const prompt = `あなたは${personaLine}。${storeSpecificSettings.locationContext}。Googleマップに口コミを書いています。

【訪問内容】
${kinmaqVisitLine}

良かった点:
${selectedKeywordTexts.map(t => `・${t}`).join("\n")}
${mentionStaff && !isCebuOcto ? `・${staffMention}の接客` : ""}
${isCebuOcto ? "・日本人スタッフの気配り" : ""}

【書き方の特徴】
${isFemale 
  ? `${isSanensou && (ageBand === "40代" || ageBand === "50代以上")
      ? "穏やかに感想を伝える。若者っぽい口調や絵文字の多用は避ける。"
      : `感情を素直に表現。${isKinmaqYokodai ? "施術後の安心感や身体の軽さを控えめに伝える。" : isSanensou ? "泊まった感想を楽しかった気持ちとして伝える。" : "楽しかった気持ちを伝える。"}`}${isSanensou && (ageBand === "40代" || ageBand === "50代以上") ? `絵文字は${params.emojiCount > 0 ? "多くても1個" : "使わない"}。` : `絵文字${isKinmaqYokodai ? "は0〜1個まで" : `${params.emojiCount}個程度使ってOK`}${isCebuOcto ? "（🌊🚤✨📸などがおすすめ）" : isMimosaKoza ? "（🎵👕など可。飲酒系は避ける）" : isKinmaqYokodai ? "（飲酒・パーティー系は禁止）" : isSanensou ? "（🏡🌿✨など可。飲酒系は禁止）" : ""}。`}`
  : `事実を淡々と伝える。絵文字は${params.emojiCount > 0 ? "1個まで" : "使わない"}。落ち着いた表現。`}
${isCebuOcto || isKinmaqYokodai ? `\nテンション: ${storeSpecificSettings.mood}` : ""}

【文体（今回）】
${styleDescriptions[params.stylePattern]}

【ルール】
・文字数: 約${params.length}文字
・店名の配置: ${storeNameInstructions[params.storeNamePosition]}
・助詞を省略した口語も自然に（例: ${isSanensou ? "泊まった、眺めよかった" : "ダーツ無料で良い、海きれい"}）
・読点: ${commaDescriptions[params.commaStyle]}
・冒頭: 毎回違う書き出しで（${isKinmaqYokodai ? "同伴・地元観光の話は出さない。" : isSanensou ? "飲み屋やバーの書き出しは使わない。一人は「と泊まり」と書かない。夫婦は「夫婦で泊まりました」と書き、「夫婦と」とは書かない。" : `${companion}と${storeName}に、は使いすぎ。別の表現で`}）
${isCebuOcto
  ? `・観光客として。楽しかった体験を。
・半日プランの効率性を強調（午後は買い物など他の予定も可能）
・安全性と楽しさの両立を言及
・日本人スタッフへの感謝も自然に`
  : isBarReplica
  ? `・${isLocal ? "地元民として。知ってることに驚かない。" : "観光客として。"}
・感情語: ${isFemale ? "感情を込めて" : "控えめに"}
・強調表現（とても、すごく）: ${isFemale ? "使ってOK" : "あまり使わない"}
${isFemale ? "・感謝の気持ちも表現OK" : ""}`
  : isMimosaKoza
  ? `・${isLocal ? "地元民として。知ってることに驚かない。" : "観光客として。"}
・業態は古着屋（アパレル）。業態を「バー」「飲み屋」と言い換えない。飲み放題・ダーツ・ビリヤード・カラオケ・ハシゴ酒・リストバンドは禁止。未成年飲酒を想起させる表現も禁止
・ドリンク: ${keywords.includes("DJ・LIVEイベントが楽しめた") ? "今回はLIVE/DJを選んでいるので、ドリンクを1回まで軽く触れてよい（例: ドリンク片手に）。主題にしない" : "ドリンクや飲酒の描写はしない。ただし「お酒ブランドのコラボT」など商品名としての言及は可"}
・感情語: ${isFemale ? "感情を込めて" : "控えめに"}
・強調表現（とても、すごく）: ${isFemale ? "使ってOK" : "あまり使わない"}
${isFemale ? "・感謝の気持ちも表現OK" : ""}
・「良かった点」に挙げた内容は、それぞれ本文で必ず1回は触れる（言い換え・短く言及でも可。省略は不可）
・締めは「音楽好きが集まる場所」「また顔を出したい」など居場所感で終えてよい。ただし「常連が多い」「毎週イベント」など未確認の事実は書かない`
  : isKinmaqYokodai
  ? `・同伴者（友達・家族・恋人・一人）や地元／観光の話は書かない
・悩んでいた期間は必ず1回、期間が分かる言葉で書く（例: 「今日から」「1週間ほど」「何ヶ月も」「何年も」）: 「${kinmaqDuration || "（指定なし）"}」。「長引く」だけでは不可。選んでいない部位（首・肩・腰など）や「国家資格」は書かない。「治った」「改善した」と結ばない
・締めは1文だけ、次のフレーズをそのまま使って結ぶ（言い換え・別の相手への変更は不可）: 「${kinmaqRecommend || "（指定なし）"}」。他院批判・「どこへ行っても〜」は書かない
・業態は整体院。毎回「洋光台」と「整体」を本文に入れる（言い換えて消さない）
・整骨院・接骨院・病院・医師・保険適用・完治・治った・再発しない・価格・円・他店比較は禁止
・飲み屋・ダーツ・カラオケ・ハシゴ酒などの表現は禁止
・営業時間・定休日は本文に書かない
・感情語: ${isFemale ? "安心感を穏やかに" : "控えめに"}
・強調表現（とても、すごく）: ${isFemale ? "使ってOK（1回まで）" : "あまり使わない"}
・「良かった点」に挙げた内容は、それぞれ本文で必ず1回は触れる（言い換え・短く言及でも可。省略は不可）
・選ばれている場合の必須語の目安: 「理学療法士の施術」→理学療法士またはPT、「筋膜整体」→筋膜、「肩こり・腰痛の相談」→肩か腰、「姿勢・動きの相談」→姿勢か動き、「長く続く不調の相談」→長引く/ずっと/慢性の不調、「洋光台駅前」→駅前または駅ちか
・選んでいない固有語は足さない（未選択なら理学療法士・PT・筋膜・肩こり・腰痛・駅前を書かない）
・禁止語: ${storeSpecificSettings.forbiddenWords.join("、")}`
  : isSanensou && sanensouSoft
  ? `・観光客として。熱海の貸別荘に泊まった
・業態は貸別荘での宿泊。温泉やバー・飲み屋とは書かない
・同行: ${sanensouCompanionRule}
・「熱海の貸別荘」を1回入れる。選んだ良かった点は触れる（言い換え可）
・口調: ${sanensouAgeTone}
・年齢・○代・歳は本文に絶対書かない（口調合わせ専用）
・感情語: ${isFemale ? (ageBand === "40代" || ageBand === "50代以上" ? "穏やかに" : "感情を込めて") : "控えめに"}
・強調表現（とても、すごく）: ${isFemale ? (ageBand === "40代" || ageBand === "50代以上" ? "控えめに" : "使ってOK") : "あまり使わない"}
${isFemale ? "・感謝の気持ちも表現OK" : ""}
・締めは「また泊まりたい」など自然でよい`
  : isSanensou
  ? `・業態は貸別荘での宿泊。バー・飲み屋・整体・古着屋・マリンツアーとは書かない
・熱海への旅行・観光として。地元の滞在とは書かない
・同行: ${sanensouCompanionRule}
・本文に「男性」「女性」とは書かない
・年齢・○代・歳は本文に絶対書かない（口調合わせ専用）
・口調: ${sanensouAgeTone}
・「熱海の貸別荘」を必ず1回入れる
・${keywords.length ? "選んだ良かった点はそれぞれ本文で必ず1回触れる。" : "良かった点は選ばれていない。良かったことや再訪の誘いは足さない。"}選んでいない岩風呂・BBQ・デッキ・花火は、気になった点に無ければ書かない
・花火: ${keywords.includes("花火を宿から見られた") ? "この滞在で宿から花火が見えた体験だけ。「必ず」「毎晩」とは書かない" : guestMentioned(concern, /花火/) ? "気になった点の花火だけ残す" : "花火には触れない"}
・朝日: ${guestMentioned(concern, /朝日|朝陽/) ? "気になった点の朝日だけ残す" : "朝日・朝陽には触れない"}
・岩風呂は温泉ではない。${keywords.includes("岩風呂がよかった") ? "岩風呂と書いてよい" : guestMentioned(concern, /岩風呂/) ? "気になった点の岩風呂だけ" : "岩風呂とは書かない"}
・${keywords.includes("デッキでBBQを楽しめた") ? "デッキでBBQ（バーベキューとは書かない）" : "BBQやデッキとは書かない"}
・スタッフ・フロント・接客・駅近・料金・「3℃涼しい」は書かない
・選んだ点の目安: ${sanensouHintLine || "（なし）"}
・感情語: ${isFemale ? "穏やかに" : "控えめに"}
・強調表現（とても、すごく）: ${isFemale ? "使ってOK（1回まで）" : "あまり使わない"}
${sanensouJaPolicyLines(rating, concern, keywords)}`
  : `・${isLocal ? "地元民として。知ってることに驚かない。" : "観光客として。"}
・感情語: ${isFemale ? "感情を込めて" : "控えめに"}
・強調表現（とても、すごく）: ${isFemale ? "使ってOK" : "あまり使わない"}
${isFemale ? "・感謝の気持ちも表現OK" : ""}`}

【冒頭のバリエーション例】
${isCebuOcto
  ? `・セブ島で${companion}とツアー参加
・${params.includeTime ? params.timeContext : "旅行中に"}${companion}と体験
・${companion}とCEBUOCTOのツアーに
・セブ旅行の目玉として
・${companion}に誘われて参加`
  : isBarReplica
  ? `・${params.includeTime ? params.timeContext : "週末に"}${companion}と飲んだ
・名護で${companion}と遊んだ
・ハシゴ酒の締めに寄った
・久しぶりに${companion}と
・仕事帰りに${companion}と
・${companion}${params.openingPattern}
・地元の飲み屋を探して
（「${companion}に誘われて行った」は使うなら1回だけ。他を優先）`
  : isMimosaKoza
  ? `・${params.includeTime ? params.timeContext : "週末に"}${companion}と古着屋へ
・コザで${companion}と買い物がてら
・沖縄市エリアまで来て${companion}と
・セレクトショップ巡りの途中で${companion}と
・一人でふらっと立ち寄った
・仕事帰りに${companion}と覗いた
・旅行の自由時間に${companion}と
${keywords.includes("DJ・LIVEイベントが楽しめた") ? `・LIVEの日に${companion}と
・DJイベントに合わせて` : ""}
（「${companion}に誘われて行った」は使うなら1回だけ。他を優先。飲み屋向けの書き出しは使わない）`
  : isKinmaqYokodai
  ? `・洋光台の整体へ行った
・${params.includeTime ? params.timeContext : "仕事終わりに"}整体へ
・Next整体KINMAQで施術を受けた
・整体の相談で洋光台駅前へ
・通いやすい整体を探して洋光台へ
・身体の調子が気になって洋光台の整体へ
（同伴・地元観光の話は出さない。飲み屋向け書き出しも使わない。未選択の肩こり・腰痛・理学療法士・筋膜は冒頭にも出さない）`
  : isSanensou
  ? `・熱海の貸別荘に泊まった
・${sanensouOpeningCompanion}
・${params.includeTime ? params.timeContext : "旅行で"}熱海の貸別荘へ
・山縁荘で一泊した
・熱海への旅行で山縁荘に泊まった
${keywords.includes("花火を宿から見られた") ? "・この日は宿から花火が見えた" : ""}
（飲み屋・バーの書き出しは使わない。一人は「と泊まり」と書かない。夫婦は「夫婦で泊まりました」）`
  : `・${params.includeTime ? params.timeContext : "週末に"}${companion}と飲んだ
・コザで${companion}と遊んだ
・ハシゴ酒の締めに寄った
・久しぶりに${companion}と
・仕事帰りに${companion}と
・${companion}${params.openingPattern}
・地元の飲み屋を探して
（「${companion}に誘われて行った」は使うなら1回だけ。他を優先）`}

${isSanensou && !sanensouSoftVoiceAllowed(rating)
  ? `【締め】\n入力にない「また来たい」「おすすめ」で締めない。文は最後まで書く。`
  : `【締めのバリエーション】\n毎回違う締めで。例: 一文で終わる、また来たい、おすすめ、感想だけ、一言（良かった）など。型にハマらない。他店との優劣比較はしない。`}

【禁止】
・同じ冒頭パターンを繰り返さない
・矛盾しない
・推しスタッフ欄に人名でない文言（例: みんな素敵、覚えてない）が入っている場合は、その文字列を文中で人名として使わず「スタッフ」とだけ表記すること
${isSanensou && !sanensouSoftVoiceAllowed(rating)
  ? ""
  : `・${rating === 5 ? "星5なのでポジティブに（大袈裟すぎない）" : `星${rating}なので適度な評価に`}
${rating < 5 ? "・小さな不満を入れても良い" : ""}`}

${isSanensou && !sanensouSoftVoiceAllowed(rating)
  ? `【入力にない言葉】\n客が書いていない賛辞や不満は足さない。`
  : `【NGワード（使いすぎ注意・別表現で）】\n最高、素敵、また行く、楽しい時間、過ごした、ゆっくり、印象的 → 使うなら1回まで。ゆっくり→落ち着いて/のんびり、印象的→覚えてる/良かった、など言い換え可。`}

自然で毎回違う構成の口コミを書いてください。`;

  try {
    console.log(`🚀 OpenAI実行開始 (JA)`, { 
      keywords, 
      staffName, 
      rating, 
      companion, 
      gender, 
      visitType,
      params 
    });
    
    const requestJa = () => openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: isSanensou && !sanensouSoftVoiceAllowed(rating)
            ? `あなたは熱海の貸別荘「山縁荘」に泊まった客です。Googleマップの短い口コミを日本語だけで書きます。必ず「熱海の貸別荘」を入れ、文は最後まで書きます。業態は宿泊です。バー・飲み・温泉・スタッフ接客・料金・必ず見える花火は書きません。未選択の花火・朝日・岩風呂・BBQは足しません。客が書いていない賛辞や不満は足しません。気になった点はやわらげません。`
            : `あなたは普通の人間です。Googleマップに短い口コミを書いています。決まった型や構造はありません。自分らしく、自由に書いてください。`
        },
        {
          role: "user",
          content: prompt
        }
      ],
      // Soft lock: do not drop sanensou temperature below other stores (see test-sanensou-policy)
      temperature: 0.95,
      max_tokens: 300,
      top_p: 0.95,
      frequency_penalty: 0.4, // 繰り返し抑制
      presence_penalty: 0.4,  // 新表現促進
    });

    let completion = await requestJa();
    let reviewText = completion.choices[0]?.message?.content || "";
    // kinmaq-yokodai のみ: 必須要素が欠けたら最大3回まで再生成
    if (isKinmaqYokodai) {
      for (let a = 0; a < 4 && !kinmaqReviewOk(reviewText, "ja", keywords, visitType, companion); a++) {
        completion = await requestJa();
        reviewText = completion.choices[0]?.message?.content || reviewText;
      }
      // 資格は未確認のため、残っていたら語句を落とす
      reviewText = reviewText.replace(/国家資格を?持つ?の?/g, "");
    }
    if (isSanensou && !sanensouSoftVoiceAllowed(rating)) {
      for (let a = 0; a < 4 && !sanensouReviewOk(reviewText, "ja", keywords, companion, concern, rating); a++) {
        completion = await requestJa();
        reviewText = completion.choices[0]?.message?.content || reviewText;
      }
      if (!sanensouReviewOk(reviewText, "ja", keywords, companion, concern, rating)) {
        reviewText = sanensouFallbackDraft({ lang: "ja", keywords, companion, concern });
      }
    }
    
    if (!reviewText) {
      throw new Error("OpenAI returned empty response");
    }
    
    console.log(`✅ OpenAI生成成功 (JA):`, reviewText);
    return reviewText.trim();
    
  } catch (error: any) {
    console.error(`❌ 口コミ生成エラー (JA):`, error);
    
    if (error.message?.includes("API key") || error.message?.includes("authentication") || error.status === 401) {
      throw new Error("APIキーの認証に失敗しました。管理者に連絡してください。");
    }
    
    if (error.message?.includes("quota") || error.message?.includes("limit") || error.status === 429) {
      throw new Error("API使用制限に達しました。しばらく待ってから再試行してください。");
    }
    
    if (error.message?.includes("network") || error.message?.includes("fetch") || error.code === "ENOTFOUND") {
      throw new Error("ネットワークエラーが発生しました。接続を確認してください。");
    }
    
    if (error.message?.includes("timeout") || error.code === "ETIMEDOUT") {
      throw new Error("リクエストがタイムアウトしました。もう一度試してください。");
    }
    
    throw new Error("口コミの生成に失敗しました。もう一度お試しください。");
  }
}
