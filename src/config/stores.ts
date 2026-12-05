// Review Booster 配下の店舗設定
// 構成: Review Booster（サービス） > 各店舗（BARVEL, CEBUOCTO, ...）。新規店舗はこの stores に追加し、パスは /{id}。
// 店舗管理の詳細: docs/店舗管理.md

// 店舗設定の型定義

export interface StoreFeatures {
  keywords: {
    enabled: boolean;
    options: {
      ja: string[];
      en: string[];
    };
  };
  companion: {
    enabled: boolean;
    options: {
      ja: string[];
      en: string[];
    };
  };
  gender: {
    enabled: boolean;
    options: {
      ja: string[];
      en: string[];
    };
  };
  visitType: {
    enabled: boolean;
    options: {
      ja: string[];
      en: string[];
    };
  };
  staffName: {
    enabled: boolean;
    placeholder: {
      ja: string;
      en: string;
    };
  };
  rating: {
    enabled: boolean;
    default: number;
  };
  /** 生成ペルソナ用。本文には出さない。未設定の店は非表示。 */
  ageBand?: {
    enabled: boolean;
    options: {
      ja: string[];
      en: string[];
    };
  };
}

export interface StoreConfig {
  // 基本情報
  id: string;
  name: string;
  nameEn: string;
  logoPath: string;
  googleMapsUrl: string;
  placeId: string;
  
  // テーマ
  theme: {
    primaryColor: string;
    secondaryColor: string;
    logoGlow: string;
  };
  
  // 機能設定（ON/OFF可能）
  features: StoreFeatures;
  
  // プロンプト用のコンテキスト
  promptContext: {
    ja: string;
    en: string;
  };

  // 設問見出しの上書き（業態ごとに文言だけ変える。未指定はページ既定）
  sectionLabels?: {
    rating?: { ja: string; en: string };
    gender?: { ja: string; en: string };
    ageBand?: { ja: string; en: string };
    visitType?: { ja: string; en: string };
    keywords?: { ja: string; en: string };
    companion?: { ja: string; en: string };
    staffName?: { ja: string; en: string };
  };

  // 1ページ構成（入力〜生成を1画面に収める）
  singlePageLayout?: boolean;

  /** お店への直接連絡。URLが空、または enabled が false のあいだはボタンを出さない。 */
  directContact?: {
    enabled: boolean;
    lineUrl: string;
  };
}

// 店舗設定データベース
export const stores: Record<string, StoreConfig> = {
  "barvel-koza": {
    id: "barvel-koza",
    name: "BARVEL KOZA",
    nameEn: "BARVEL KOZA",
    logoPath: "/barvel-logo.png",
    googleMapsUrl: "https://local.google.com/place?placeid=ChIJGWb3_AwT5TQRjGx04c24hBk&utm_medium=noren&utm_source=gbp&utm_campaign=2026",
    placeId: "ChIJGWb3_AwT5TQRjGx04c24hBk",
    
    theme: {
      primaryColor: "#06b6d4", // cyan
      secondaryColor: "#a855f7", // purple
      logoGlow: "drop-shadow(0 0 20px rgba(255, 0, 0, 0.6)) drop-shadow(0 0 40px rgba(0, 255, 255, 0.4))"
    },
    
    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "ダーツ・ビリヤード無料",
            "時間無制限飲み放題",
            "出入り自由・ハシゴ酒",
            "スタッフ最高"
          ],
          en: [
            "Free Darts & Pool",
            "Unlimited Time All-You-Can-Drink",
            "Free Entry/Exit",
            "Amazing Staff"
          ]
        }
      },
      companion: {
        enabled: true,
        options: {
          ja: ["友達", "同僚", "恋人", "一人"],
          en: ["Friends", "Coworkers", "Partner", "Solo"]
        }
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"]
        }
      },
      visitType: {
        enabled: true,
        options: {
          ja: ["地元", "観光"],
          en: ["Local", "Tourist"]
        }
      },
      staffName: {
        enabled: true,
        placeholder: {
          ja: "いれば教えてください（名前・特徴どちらでもOK）",
          en: "If any (name or description OK)"
        }
      },
      rating: {
        enabled: true,
        default: 5
      }
    },
    
    promptContext: {
      ja: "沖縄県コザのバー「BARVEL KOZA」。ダーツ・ビリヤード・カラオケ無料、時間無制限飲み放題が特徴。20代〜30代の若者に人気。",
      en: "BARVEL KOZA is a bar in Koza, Okinawa. Features free darts, pool, karaoke, and unlimited time all-you-can-drink. Popular with young adults in their 20s-30s."
    },
    singlePageLayout: false
  },

  "barvel": {
    id: "barvel",
    name: "BARVEL",
    nameEn: "BARVEL",
    logoPath: "/barvel-honten-logo.png",
    googleMapsUrl: "https://maps.google.com/",
    placeId: "",

    theme: {
      primaryColor: "#06b6d4",
      secondaryColor: "#a855f7",
      logoGlow: "drop-shadow(0 0 20px rgba(255, 0, 0, 0.6)) drop-shadow(0 0 40px rgba(0, 255, 255, 0.4))"
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "ダーツ・カラオケ無料",
            "時間無制限飲み放題",
            "出入り自由・ハシゴ酒",
            "スタッフ最高"
          ],
          en: [
            "Free Darts & Karaoke",
            "Unlimited Time All-You-Can-Drink",
            "Free Entry/Exit",
            "Amazing Staff"
          ]
        }
      },
      companion: {
        enabled: true,
        options: {
          ja: ["友達", "同僚", "恋人", "一人"],
          en: ["Friends", "Coworkers", "Partner", "Solo"]
        }
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"]
        }
      },
      visitType: {
        enabled: true,
        options: {
          ja: ["地元", "観光"],
          en: ["Local", "Tourist"]
        }
      },
      staffName: {
        enabled: true,
        placeholder: {
          ja: "いれば教えてください（名前・特徴どちらでもOK）",
          en: "If any (name or description OK)"
        }
      },
      rating: {
        enabled: true,
        default: 5
      }
    },

    promptContext: {
      ja: "沖縄県沖縄市上地のアミューズメントバー「BARVEL」本店。NEWバビロンビル4F。「誰でも気軽に楽しめる」がコンセプトで、賑やかな雰囲気。ダーツ・カラオケ・ビリヤード完備。サイコロゲームやスタッフとの交流も人気。料金は1時間2,000円・2時間3,000円・時間無制限3,500円。単品900円・スタッフドリンク1,000円。ダーツ・カラオケ無料、リストバンドで再入場無料。21:00〜翌3:00（金土は5:00）、木曜定休。予約なしOK、団体はInstagram DM。現金・クレジット・PayPay等対応。",
      en: "BARVEL (main store), amusement bar in Ueji, Okinawa City (NEW Babylon Bldg 4F). Concept: fun for everyone, lively vibe. Darts, karaoke, billiards. Popular for dice games and staff interaction. Pricing: 1h ¥2,000, 2h ¥3,000, unlimited ¥3,500. Single drink ¥900, staff drink ¥1,000. Darts and karaoke free; re-entry free with wristband. Open 21:00-3:00 (Fri/Sat until 5:00), closed Thu. Walk-ins OK; groups can reserve via Instagram DM. Cash, cards, PayPay accepted."
    },
    singlePageLayout: false
  },

  "cebuocto": {
    id: "cebuocto",
    name: "CEBUOCTO",
    nameEn: "CEBUOCTO (セブオクト)",
    logoPath: "/cebuocto-logo.png",
    googleMapsUrl: "https://maps.app.goo.gl/zM4SC3s4k7rMazSbA",
    placeId: "cebuocto", // Google Place IDが必要な場合は後で更新
    
    theme: {
      primaryColor: "#0d9488",   // 南国・海をイメージした teal
      secondaryColor: "#f59e0b", // サンセット・温かみの amber
      logoGlow: "drop-shadow(0 0 12px rgba(13, 148, 136, 0.4)) drop-shadow(0 0 24px rgba(245, 158, 11, 0.2))"
    },
    
    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "海がキレイ",
            "スタッフが親切",
            "写真・動画が最高",
            "安心・安全",
            "大興奮",
            "シュノーケル",
            "イルカに会えた",
            "ウミガメに会えた",
            "景色が絶景",
            "コスパ良い",
            "食事が美味しい",
            "一生の思い出"
          ],
          en: [
            "Beautiful sea",
            "Friendly staff",
            "Great photos/videos",
            "Safe & secure",
            "So exciting",
            "Snorkeling",
            "Saw dolphins",
            "Saw sea turtles",
            "Stunning views",
            "Great value",
            "Delicious food",
            "Memory of a lifetime"
          ]
        }
      },
      companion: {
        enabled: true,
        options: {
          ja: ["友達", "家族", "恋人", "一人"],
          en: ["Friends", "Family", "Partner", "Solo"]
        }
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"]
        }
      },
      visitType: {
        enabled: false, // セブ島観光客専用なので不要
        options: {
          ja: ["観光"],
          en: ["Tourist"]
        }
      },
      staffName: {
        enabled: false, // 仕様上、スタッフ名は禁止
        placeholder: {
          ja: "",
          en: ""
        }
      },
      rating: {
        enabled: true,
        default: 5
      }
    },
    
    promptContext: {
      ja: "セブ島のマリンアクティビティツアー「CEBUOCTO（セブオクト）」。半日プランで効率的に、パラセーリング・アイランドホッピング・シュノーケルなどが楽しめる。海がキレイ、イルカやウミガメに会えることも。日本人スタッフが親切で写真・動画も撮ってくれ、安心・安全。",
      en: "Marine activity tour in Cebu 'CEBUOCTO'. Half-day plan for time efficiency. Parasailing, island hopping, snorkeling. Crystal clear sea, dolphins and sea turtles. Japanese staff are friendly, take great photos/videos, and ensure safety."
    },
    singlePageLayout: true
  },


  /**
   * MIMO$A KOZA — 自社古着（ヴィンテージ×音楽コンセプト・沖縄市・コザ）
   * Maps共有URLは公式サイト（mimosa-koza-web）の確定リンク。placeId(ChIJ)は本文未確認のため空。
   * キーワード改訂 2026-11-07: docs/plans/2026-11-07-mimosa-koza-rb-keyword-workorder.md
   */
  "mimosa-koza": {
    id: "mimosa-koza",
    name: "MIMO$A KOZA",
    nameEn: "MIMO$A KOZA",
    logoPath: "/mimosa-koza-logo.png",
    googleMapsUrl: "https://maps.app.goo.gl/PLDHWVEn6xhuz6aW9",
    placeId: "",

    theme: {
      primaryColor: "#c9a962",
      secondaryColor: "#3d2914",
      logoGlow:
        "drop-shadow(0 0 14px rgba(201, 169, 98, 0.45)) drop-shadow(0 0 28px rgba(61, 41, 20, 0.35))",
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "コザ・沖縄市エリアで寄りやすい",
            "アーティストTやUS古着が豊富",
            "メンズもレディースも楽しめる",
            "店内の音楽と空気感が良かった",
            "スタッフの接客・コーディネート提案",
            "DJ・LIVEイベントが楽しめた",
          ],
          en: [
            "Easy to stop by in Koza / Okinawa City",
            "Artist tees & US vintage",
            "Both menswear and womenswear",
            "Music & vibe in the shop",
            "Staff help & styling tips",
            "DJ & live events",
          ],
        },
      },
      companion: {
        enabled: true,
        options: {
          ja: ["友達", "家族", "恋人", "一人"],
          en: ["Friends", "Family", "Partner", "Solo"],
        },
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"],
        },
      },
      visitType: {
        enabled: true,
        options: {
          ja: ["地元", "観光"],
          en: ["Local", "Tourist"],
        },
      },
      staffName: {
        enabled: true,
        placeholder: {
          ja: "いれば教えてください（名前・特徴どちらでもOK）",
          en: "If any (name or description OK)",
        },
      },
      rating: {
        enabled: true,
        default: 5,
      },
    },

    promptContext: {
      ja: "沖縄市諸見里（コザ）の古着屋「MIMO$A KOZA」。アーティストTとUS古着（企業・お酒ブランドのコラボデザインT等）が中心で、メンズ・レディースあり。店内の音楽と空気感が核で、DJ・LIVEイベントも開く、音楽と古着のコミュニティの拠点。",
      en: "MIMO$A KOZA: vintage clothing store in Moromizato, Okinawa City (Koza). Mainly artist tees and US vintage (including corporate and beer/liquor brand collab tees), for men and women. Music-driven atmosphere; also hosts DJ & live events — a community spot for music and vintage lovers.",
    },
    singlePageLayout: false,
  },

  "bar-replica": {
    id: "bar-replica",
    name: "BAR REPLICA",
    nameEn: "BAR REPLICA",
    logoPath: "/bar-replica-logo.png",
    googleMapsUrl: "https://local.google.com/place?placeid=ChIJf3vflBtV5DQRMXZ5XhkdRyg&utm_medium=noren&utm_source=gbp&utm_campaign=2026",
    placeId: "ChIJf3vflBtV5DQRMXZ5XhkdRyg",

    theme: {
      primaryColor: "#3A92A4",
      secondaryColor: "#A8383B",
      logoGlow: "drop-shadow(0 0 12px rgba(58, 146, 164, 0.5)) drop-shadow(0 0 24px rgba(168, 56, 59, 0.3))"
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: ["🎯 ダーツ・カラオケ無料", "💸 女性無料・コスパ最強", "🗽 アメリカンな雰囲気", "🌃 朝まで遊べる・2次会"],
          en: ["🎯 Free Darts & Karaoke", "💸 Women Free / Great Value", "🗽 American Vibe", "🌃 Open late / 2nd party"]
        }
      },
      companion: {
        enabled: true,
        options: { ja: ["友達", "同僚", "恋人", "一人"], en: ["Friends", "Coworkers", "Partner", "Solo"] }
      },
      gender: {
        enabled: true,
        options: { ja: ["男性", "女性"], en: ["Male", "Female"] }
      },
      visitType: {
        enabled: true,
        options: { ja: ["地元・沖縄住み", "旅行・観光"], en: ["Local", "Tourist"] }
      },
      staffName: {
        enabled: true,
        placeholder: { ja: "いれば教えてください（名前・特徴どちらでもOK）", en: "If any (name or description OK)" }
      },
      rating: {
        enabled: true,
        default: 5
      }
    },

    promptContext: {
      ja: "沖縄県名護市にあるアメリカンスタイルのバー『BAR REPLICA』。最大の特徴は女性飲み放題無料、男性2時間3500円の圧倒的コスパ。店内ではダーツ、ビアポン、カラオケが無料で遊び放題。朝まで営業（金土は翌5時まで）しており、2次会や3次会に最適。外国人客も多く国際色豊かな雰囲気。",
      en: "BAR REPLICA, an American-style bar in Nago, Okinawa. Features free all-you-can-drink for women and 3,500 yen for 2 hours for men. Free darts, beer pong, and karaoke. Open late (until 5 AM on weekends), perfect for after-parties. Great international vibe with many foreign customers."
    },
    singlePageLayout: true
  },

  /**
   * Next整体KINMAQ 横浜洋光台駅前院
   * 方針: docs/plans/2026-11-25-kinmaq-yokodai-rb-workorder.md
   * placeId(ChIJ)未確認のため空。Mapsは依頼者共有URL。
   */
  "kinmaq-yokodai": {
    id: "kinmaq-yokodai",
    name: "Next整体KINMAQ 横浜洋光台駅前院",
    nameEn: "Next Seitai KINMAQ Yokohama Yokodai",
    logoPath: "/kinmaq-yokodai-logo.png",
    googleMapsUrl: "https://share.google/vk67zWd5RHiL3DzZP",
    placeId: "",

    theme: {
      primaryColor: "#0A2744",
      secondaryColor: "#4F8FBF",
      logoGlow:
        "drop-shadow(0 0 12px rgba(10, 39, 68, 0.45)) drop-shadow(0 0 24px rgba(79, 143, 191, 0.3))",
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "洋光台駅前",
            "理学療法士の施術",
            "筋膜整体",
            "肩こり・腰痛の相談",
            "姿勢・動きの相談",
            "長く続く不調の相談",
          ],
          en: [
            "Near Yokodai Station",
            "Treatment by physical therapists",
            "Fascia-focused seitai",
            "For stiff shoulders & lower back",
            "For posture & movement",
            "For lingering discomfort",
          ],
        },
      },
      // companion 枠を「おすすめ相手」に転用（同伴ではない）
      companion: {
        enabled: true,
        options: {
          ja: [
            "長い不調で相談したい人",
            "原因から整えたい人",
            "初めての整体選びに悩んでいる人",
            "もっと元気に日々を過ごしたい人",
          ],
          en: [
            "People with lingering discomfort",
            "People who want to address the cause",
            "First-timers choosing a seitai clinic",
            "People who want more energy day to day",
          ],
        },
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"],
        },
      },
      // visitType 枠を「症状の期間」に転用（地元／観光ではない）
      visitType: {
        enabled: true,
        options: {
          ja: ["今日から", "1週間前から", "何ヶ月も前から", "何年も前から"],
          en: ["Since today", "About a week", "For months", "For years"],
        },
      },
      staffName: {
        enabled: false,
        placeholder: {
          ja: "",
          en: "",
        },
      },
      rating: {
        enabled: true,
        default: 5,
      },
    },

    sectionLabels: {
      rating: { ja: "評価", en: "Rating" },
      gender: { ja: "性別を選んでください", en: "Select your gender" },
      visitType: {
        ja: "どのくらいの期間、悩んでいましたか？",
        en: "How long had you been dealing with it?",
      },
      keywords: { ja: "良かったこと（複数可）", en: "What went well (multi)" },
      companion: {
        ja: "どんな人におすすめですか？",
        en: "Who would you recommend this to?",
      },
    },

    promptContext: {
      ja: "横浜市磯子区・洋光台駅前の整体院「Next整体KINMAQ 横浜洋光台駅前院」。国家資格の理学療法士による筋膜整体。肩こり・腰痛・姿勢や動きの相談に対応。整骨院・保険適用・効果保証・料金断定は書かない。visitTypeは症状の期間、companionはおすすめ相手（同伴ではない）。",
      en: "Next Seitai KINMAQ Yokohama Yokodai: a seitai clinic near Yokodai Station. visitType=symptom duration, companion=recommend-for persona (not who you came with). No cure/insurance/price claims.",
    },
    // 院向け: 評価→性別→良かったこと→期間→おすすめ の順で1画面
    singlePageLayout: true,
  },

  /**
   * 山縁荘（San en sou）— 熱海・上多賀の貸切貸別荘
   * 方針: docs/plans/2026-11-29-sanensou-rb-workorder.md
   * placeId(ChIJ)未確認のため空。Mapsは依頼者共有URL。legacy-generator のまま。
   * 公式ロゴは黒文字の透過PNG。画面は明るいセージなので反転しない。
   */
  "sanensou": {
    id: "sanensou",
    name: "山縁荘",
    nameEn: "San en sou",
    // /rb/ prefix: maplabo.jp proxies /rb/* to Vercel; root /sanensou-logo.png hits Map Labo HTML
    logoPath: "/rb/sanensou-logo.png",
    googleMapsUrl: "https://share.google/TRhm8jBJ9NjvFXlVj",
    placeId: "",

    theme: {
      primaryColor: "#b35f18",
      secondaryColor: "#242424",
      logoGlow: "none",
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "景色・夜景がよかった",
            "貸切一軒家で気がねなく過ごせた",
            "岩風呂がよかった",
            "デッキでBBQを楽しめた",
            "花火を宿から見られた",
            "山の上が静かで落ち着いていた",
          ],
          en: [
            "Great views and night views",
            "Had the whole house to ourselves",
            "Loved the rock bath",
            "Enjoyed BBQ on the deck",
            "Watched fireworks from the villa",
            "Quiet and calm up in the mountains",
          ],
        },
      },
      companion: {
        enabled: true,
        options: {
          ja: ["家族", "友達", "恋人", "夫婦"],
          en: ["Family", "Friends", "Partner", "Couple"],
        },
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"],
        },
      },
      ageBand: {
        enabled: true,
        options: {
          ja: ["20代", "30代", "40代", "50代以上"],
          en: ["20s", "30s", "40s", "50+"],
        },
      },
      visitType: {
        enabled: false,
        options: {
          ja: ["旅行・観光"],
          en: ["Travel / sightseeing"],
        },
      },
      staffName: {
        enabled: false,
        placeholder: {
          ja: "",
          en: "",
        },
      },
      rating: {
        enabled: true,
        default: 5,
      },
    },

    sectionLabels: {
      rating: { ja: "評価", en: "Rating" },
      gender: { ja: "ご本人", en: "About you" },
      ageBand: {
        ja: "年代（任意）",
        en: "Age range (optional)",
      },
      keywords: {
        ja: "良かったポイント（複数選択OK）",
        en: "What went well (select all that apply)",
      },
      companion: {
        ja: "どなたと泊まりましたか？",
        en: "Who did you stay with?",
      },
    },

    directContact: {
      enabled: false,
      lineUrl: "",
    },

    promptContext: {
      ja: "静岡県熱海市上多賀の高台にある、海と街を一望できる貸切一軒家「山縁荘」。一日一組の貸別荘。岩風呂、デッキでのBBQ（食材は持参）、セルフチェックイン。花火はその滞在で見えたときだけ書く。朝日は選択肢に無いので書かない（気になった点に客が書いたときだけ残す）。温泉・食事提供・フロント接客はない。駅徒歩・料金・「必ず花火」・「3℃涼しい」・方角の断定は書かない。",
      en: "San en sou is a one-group private rental villa on a hill in Kamitaga, Atami, Shizuoka, with views over the sea and town, a rock bath, and deck BBQ (guests bring food). Self check-in. Mention fireworks only as this stay's experience. Do not mention sunrise unless the guest wrote it in their concern (it is not a survey option). No hot spring, no meals, no front-desk service. Do not claim walking distance to the station, prices, guaranteed fireworks, a compass direction, or that it is always 3 degrees cooler.",
    },
    singlePageLayout: true,
  },

  // マスターテンプレート（新規店舗用のコピー元。質問項目・UIはBARVELと同じ。名前・ロゴ・URL・キーワードだけ差し替えて使う）
  "_template": {
    id: "_template",
    name: "テンプレート店舗",
    nameEn: "Template Store",
    logoPath: "/template-logo.png",
    googleMapsUrl: "https://maps.google.com/",
    placeId: "template",

    theme: {
      primaryColor: "#06b6d4",
      secondaryColor: "#a855f7",
      logoGlow: "drop-shadow(0 0 20px rgba(6, 182, 212, 0.4)) drop-shadow(0 0 40px rgba(168, 85, 247, 0.3))"
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "ダーツ・ビリヤード無料",
            "時間無制限飲み放題",
            "出入り自由・ハシゴ酒",
            "スタッフ最高"
          ],
          en: [
            "Free Darts & Pool",
            "Unlimited Time All-You-Can-Drink",
            "Free Entry/Exit",
            "Amazing Staff"
          ]
        }
      },
      companion: {
        enabled: true,
        options: {
          ja: ["友達", "同僚", "恋人", "一人"],
          en: ["Friends", "Coworkers", "Partner", "Solo"]
        }
      },
      gender: {
        enabled: true,
        options: {
          ja: ["男性", "女性"],
          en: ["Male", "Female"]
        }
      },
      visitType: {
        enabled: true,
        options: {
          ja: ["地元", "観光"],
          en: ["Local", "Tourist"]
        }
      },
      staffName: {
        enabled: true,
        placeholder: {
          ja: "いれば教えてください（名前・特徴どちらでもOK）",
          en: "If any (name or description OK)"
        }
      },
      rating: {
        enabled: true,
        default: 5
      }
    },

    promptContext: {
      ja: "（ここに店舗の説明を書く）",
      en: "(Store description here)"
    },
    singlePageLayout: false
  }
};

// ヘルパー関数
export function getStoreConfig(storeId: string): StoreConfig | null {
  return stores[storeId] || null;
}

/** 公開する店舗IDのみ。_template はコピー用のため一覧に含めない */
export function getAllStoreIds(): string[] {
  return Object.keys(stores).filter((id) => !id.startsWith("_"));
}

export function isValidStoreId(storeId: string): boolean {
  return storeId in stores;
}
