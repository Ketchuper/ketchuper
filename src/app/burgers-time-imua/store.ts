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
}

export type ReviewMode = "legacy-generator" | "neutral-invite";

export interface StoreConfig {
  // 基本情報
  id: string;
  name: string;
  nameEn: string;
  logoPath: string;
  googleMapsUrl: string;
  googleReviewUrl?: string;
  instagramUrl?: string;
  areaLabel?: { ja: string; en: string };
  reviewMode?: ReviewMode;
  placeId: string;

  // テーマ
  theme: {
    primaryColor: string;
    secondaryColor: string;
    logoGlow: string;
    paperColor?: string;
    inkColor?: string;
  };

  // 機能設定（ON/OFF可能）
  features: StoreFeatures;

  // プロンプト用のコンテキスト
  promptContext: {
    ja: string;
    en: string;
  };

  // 1ページ構成（入力〜生成を1画面に収める）
  singlePageLayout?: boolean;
}

// 店舗設定データベース
export const stores: Record<string, StoreConfig> = {
  "burgers-time-imua": {
    id: "burgers-time-imua",
    name: "BURGER'S TIME IMUA",
    nameEn: "BURGER'S TIME IMUA",
    logoPath: "/burgers-time-imua-logo.jpg",
    googleMapsUrl: "https://www.google.com/maps/place/Burger's+Time+IMUA+%7C+%E5%8C%97%E8%B0%B7%E3%83%8F%E3%83%B3%E3%83%90%E3%83%BC%E3%82%AC%E3%83%BC/@26.3064904,127.7575703,17z/data=!4m8!3m7!1s0x34e513001536a1d5:0x49e0058f7bdb232d!8m2!3d26.3064904!4d127.7601452!9m1!1b1!16s%2Fg%2F11vzw3jm4j",
    instagramUrl: "https://www.instagram.com/burgers_time_imua/",
    areaLabel: { ja: "沖縄・北谷", en: "Chatan, Okinawa" },
    reviewMode: "legacy-generator",
    placeId: "",

    theme: {
      primaryColor: "#E31C23",
      secondaryColor: "#1A1A1A",
      logoGlow: "none",
      paperColor: "#F6E7C1",
      inkColor: "#1A1A1A"
    },

    features: {
      keywords: {
        enabled: true,
        options: {
          ja: [
            "肉の味がしっかりしたハンバーガー",
            "ランチにぴったりだった",
            "スマッシュバーガーが香ばしかった",
            "パインのIMUAバーガー",
            "アラハビーチの近くで寄りやすかった",
            "キッズバーガーとキッズスペース"
          ],
          en: [
            "Juicy beef burger",
            "Great for lunch",
            "Crispy smash burger",
            "Pineapple IMUA burger",
            "Easy stop near Araha Beach",
            "Kids burger and kids space"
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
        enabled: false,
        options: { ja: [], en: [] }
      },
      visitType: {
        enabled: true,
        options: {
          ja: ["地元", "観光"],
          en: ["Local", "Visiting"]
        }
      },
      staffName: {
        enabled: false,
        placeholder: { ja: "", en: "" }
      },
      rating: {
        enabled: true,
        default: 5
      }
    },

    promptContext: {
      ja: "沖縄県北谷町、アラハビーチ近くのハンバーガー店 BURGER'S TIME IMUA。下書きには毎回「北谷」と「ハンバーガー」を入れる。選んだ項目以外の料理・設備、価格、閉店時刻、アメリカンビレッジは書かない。",
      en: "BURGER'S TIME IMUA is a burger restaurant in Chatan, Okinawa, near Araha Beach. Every review must say Chatan and burger. Do not mention prices, closing time, or American Village."
    },
    singlePageLayout: true
  }
};
export function getStoreConfig(id: string): StoreConfig | null { return stores[id] ?? null; }
