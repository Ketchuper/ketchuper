"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { getStoreConfig, StoreConfig } from "@/config/stores";
import { generateReview } from "../actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Loader2, Copy, ExternalLink, Sparkles, Star } from "lucide-react";
import { buildDirectContactMessage, buildDirectContactUrl, directContactVisible } from "@/lib/sanensouPolicy";

// クライアントIDを生成・保持（店舗ごと）
function getClientId(storeId: string): string {
  if (typeof window === "undefined") return "server";

  // iOS Safari / 内部ブラウザ等で sessionStorage が無効なケースがあるためガードする
  // ここで例外を投げるとコンポーネントがクラッシュし、白画面になることがある。
  const key = `${storeId}-client-id`;
  try {
    let clientId = sessionStorage.getItem(key);
    if (!clientId) {
      clientId = `${storeId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      sessionStorage.setItem(key, clientId);
    }
    return clientId;
  } catch {
    return `${storeId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default function StoreReviewBooster() {
  const params = useParams();
  const storeId = params.storeId as string;
  
  const [storeConfig, setStoreConfig] = useState<StoreConfig | null>(null);
  const [language, setLanguage] = useState<"ja" | "en">("ja");
  const [rating, setRating] = useState(5);
  const [concern, setConcern] = useState("");
  const loadedStore = useRef<string | null>(null);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [staff, setStaff] = useState("");
  const [companion, setCompanion] = useState("");
  const [gender, setGender] = useState("");
  const [ageBand, setAgeBand] = useState("");
  const [visitType, setVisitType] = useState("");
  const [review, setReview] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [clientId, setClientId] = useState("default");
  const [notFound, setNotFound] = useState(false);

  // 店舗設定を読み込み
  useEffect(() => {
    const config = getStoreConfig(storeId);
    if (!config) {
      // 店舗が見つからない場合
      setNotFound(true);
      return;
    }
    
    setStoreConfig(config);
    setRating(config.features.rating.default);
    if (storeId === "sanensou" && loadedStore.current !== storeId) {
      loadedStore.current = storeId;
      setConcern("");
      setKeywords([]);
      setReview("");
    }
    
    // デフォルト値を設定（kinmaq-yokodai のみ Toggle の value に合わせ ja キー固定。他店は従来どおり）
    const useJaKeys = storeId === "kinmaq-yokodai" || storeId === "sanensou";
    const pick = (opts: { ja: string[]; en: string[] }) =>
      (useJaKeys ? opts.ja[0] : opts[language][0]) || "";
    if (config.features.companion.enabled) {
      setCompanion(pick(config.features.companion.options));
    }
    if (config.features.gender.enabled) {
      setGender(pick(config.features.gender.options));
    }
    setAgeBand("");
    if (config.features.visitType.enabled) {
      setVisitType(pick(config.features.visitType.options));
    } else if (storeId === "sanensou") {
      // 無効時の state は ""。undefined ではないので generateReview の既定「地元」には落ちない。
      setVisitType("");
    }
  }, [storeId, language]);

  // クライアントIDを初期化
  useEffect(() => {
    if (storeId) {
      setClientId(getClientId(storeId));
    }
  }, [storeId]);

  // レビュー生成
  const handleGenerate = async () => {
    if (!storeConfig) return;
    
    setLoading(true);
    setReview("");
    
    try {
      const text = await generateReview(
        keywords,
        staff,
        rating,
        companion,
        gender,
        visitType,
        language,
        clientId,
        storeId,
        storeId === "sanensou" && rating <= 3 ? concern : "",
        storeId === "sanensou" ? ageBand : ""
      );
      setReview(text);
      
      // 自動スクロール
      setTimeout(() => {
        document.getElementById('review-result')?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'center' 
        });
      }, 100);
    } catch (error: any) {
      console.error("口コミ生成エラー:", error);
      
      let errorMsg = "";
      if (error?.message?.includes("API key")) {
        errorMsg = language === "ja"
          ? "⚠️ API設定エラー\n管理者に連絡してください。"
          : "⚠️ API Configuration Error\nPlease contact the administrator.";
      } else if (error?.message?.includes("fetch") || error?.message?.includes("network")) {
        errorMsg = language === "ja"
          ? "⚠️ ネットワークエラー\nインターネット接続を確認してください。"
          : "⚠️ Network Error\nPlease check your internet connection.";
      } else if (error?.message?.includes("timeout")) {
        errorMsg = language === "ja"
          ? "⚠️ タイムアウト\n時間がかかりすぎています。もう一度試してください。"
          : "⚠️ Timeout\nTaking too long. Please try again.";
      } else {
        errorMsg = language === "ja"
          ? `⚠️ エラーが発生しました\n${error?.message || "もう一度試してください。"}`
          : `⚠️ An error occurred\n${error?.message || "Please try again."}`;
      }
      
      alert(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // コピー専用関数
  const copyReviewText = async () => {
    try {
      await navigator.clipboard.writeText(review);
      return true;
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = review;
      textArea.style.position = "fixed";
      textArea.style.left = "-999999px";
      textArea.style.top = "-999999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (err2) {
        console.error("コピー失敗:", err2);
      }
      document.body.removeChild(textArea);
      return ok;
    }
  };

  const handleCopy = async () => {
    const copySuccess = await copyReviewText();
    if (copySuccess) {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } else {
      const msg = language === "ja"
        ? "⚠️ コピーに失敗しました。\n\n上のテキストを長押しして手動でコピーしてください。"
        : "⚠️ Copy failed.\n\nPlease long press the text above to copy manually.";
      alert(msg);
    }
  };

  // Googleマップを開く専用関数
  const handleOpenGoogleMaps = () => {
    if (storeConfig) {
      window.open(storeConfig.googleMapsUrl, "_blank");
    }
  };

  const handleCopyAndOpenGoogle = async () => {
    const copySuccess = await copyReviewText();
    if (copySuccess) {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
      handleOpenGoogleMaps();
      return;
    }
    const msg = language === "ja"
      ? "⚠️ コピーに失敗しました。\n\n上のテキストを長押しして手動でコピーしてから、Googleを開いてください。"
      : "⚠️ Copy failed.\n\nPlease long press the text above to copy, then open Google.";
    alert(msg);
  };

  const handleDirectContact = () => {
    if (!storeConfig?.directContact || !directContactVisible(storeConfig.directContact)) return;
    const message = buildDirectContactMessage({
      rating,
      concern,
      keywords,
      draft: review,
    });
    const url = buildDirectContactUrl(storeConfig.directContact.lineUrl, message);
    if (url) window.open(url, "_blank");
  };

  if (notFound) {
    return (
      <div className="min-h-dvh bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">❌</div>
          <div className="text-xl mb-4">店舗が見つかりません</div>
          <a href="/" className="text-cyan-500 underline">トップページに戻る</a>
        </div>
      </div>
    );
  }

  if (!storeConfig) {
    if (storeId === "sanensou") {
      return (
        <div className="min-h-dvh flex items-center justify-center" style={{ background: "#2f463e", color: "#d8edee" }}>
          <div className="text-xl">読み込み中...</div>
        </div>
      );
    }
    return (
      <div className="min-h-dvh bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">⏳</div>
          <div className="text-xl">読み込み中...</div>
        </div>
      </div>
    );
  }

  const isSinglePage = storeConfig.singlePageLayout === true;
  const isCebuocto = storeId === "cebuocto";
  const isVilla = storeId === "sanensou";

  return (
    /* 下余白: base + safe-area。pb のみ変更のため max-w / grid 列数には影響しない */
    <div
      className={isVilla
        ? "min-h-dvh font-sans px-3 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:py-10"
        : `min-h-dvh text-white font-sans pt-4 px-4 ${
        isSinglePage
          ? "pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]"
          : "pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]"
      } ${
        isCebuocto
          ? "bg-gradient-to-b from-slate-900 via-teal-950/30 to-slate-900 selection:bg-teal-500/50"
          : "bg-black selection:bg-cyan-500"
      }`}
      style={isVilla ? { background: "linear-gradient(165deg, #4d6940 0%, #2f463e 46%, #243832 100%)" } : undefined}
    >
    <div
      className={isVilla ? "mx-auto w-full max-w-[440px] px-5 pb-8 pt-6 sm:max-w-[520px]" : "contents"}
      style={isVilla ? {
        borderRadius: 44,
        background: "linear-gradient(180deg, rgba(251,255,255,0.92) 0%, rgba(246,253,248,0.55) 120px, rgba(184,198,192,0.2) 180px), linear-gradient(180deg, #c5d4cd 0%, #a8b7b0 38%, #98a9a2 100%)",
        boxShadow: "0 24px 60px rgba(20, 36, 31, 0.28)",
      } : undefined}
    >
      {/* ヘッダーエリア */}
      <header className={isVilla ? "text-center pt-1 pb-1" : `text-center animate-in slide-in-from-top duration-500 ${isSinglePage ? "py-3" : "py-6"}`}>
        {/* 横長ロゴは max-w-full でビューポート外へはみ出さない */}
        <div className={`relative flex w-full max-w-full items-center justify-center px-1 ${isVilla ? "h-16" : "h-20"}`}>
          <img 
            src={storeConfig.logoPath}
            alt={storeConfig.name} 
            className={isVilla
              ? "h-14 max-h-16 w-auto max-w-full object-contain mx-auto"
              : "h-20 max-h-20 w-auto max-w-full object-contain mx-auto animate-pulse-glow"}
            style={isVilla ? { filter: "none", animation: "none" } : {
              filter: storeConfig.theme.logoGlow,
              animation: 'pulse-glow 2s ease-in-out infinite'
            }}
          />
        </div>
        {isVilla && <div className="mx-auto mt-1 h-1.5 w-1.5 rounded-full" style={{ background: "#a8d551" }} aria-hidden />}

        {isVilla && (
          <div className="mt-5 space-y-2 px-1 text-center">
            <h1 className="text-[1.45rem] font-medium leading-snug tracking-tight text-[#052424]">
              {language === "ja" ? "口コミの下書きをつくるページです" : "This page helps you draft a review"}
            </h1>
            <p className="text-[15px] leading-relaxed text-[#3f4f4a]">
              {language === "ja"
                ? "当てはまるものを選ぶと文章ができます。コピーしてGoogleに貼るだけです。"
                : "Pick what fits, get a draft, then copy and paste it on Google."}
            </p>
          </div>
        )}
        
        {/* 言語切り替え */}
        <div className={isVilla ? "mt-4 flex justify-center gap-2" : `flex justify-center gap-2 ${isSinglePage ? "mt-2" : "mt-4"}`}>
          <button
            onClick={() => setLanguage("ja")}
            className={isVilla
              ? "rounded-full px-4 py-2 text-sm font-medium"
              : `rounded-lg font-bold transition-all ${
              language === "ja" ? "text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            } ${isSinglePage ? "px-4 py-1.5 text-sm" : "px-6 py-2"}`}
            style={isVilla
              ? { background: language === "ja" ? "#002627" : "#b1c0b9", color: language === "ja" ? "#d8edee" : "#66716d" }
              : language === "ja" ? {
              background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`
            } : undefined}
          >
            🇯🇵 日本語
          </button>
          <button
            onClick={() => setLanguage("en")}
            className={isVilla
              ? "rounded-full px-4 py-2 text-sm font-medium"
              : `rounded-lg font-bold transition-all ${
              language === "en" ? "text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            } ${isSinglePage ? "px-4 py-1.5 text-sm" : "px-6 py-2"}`}
            style={isVilla
              ? { background: language === "en" ? "#002627" : "#b1c0b9", color: language === "en" ? "#d8edee" : "#66716d" }
              : language === "en" ? {
              background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`
            } : undefined}
          >
            🌐 English
          </button>
        </div>
      </header>

      {isVilla && (
      <style jsx global>{`
        .villa-chip {
          background: #b1c0b9 !important;
          color: #66716d !important;
        }
        .villa-chip[data-state="on"] {
          background: #002627 !important;
          color: #d8edee !important;
        }
        .villa-cta,
        .villa-cta:disabled {
          background: #002627 !important;
          color: #f7ffff !important;
          box-shadow: 0 10px 24px rgba(0, 38, 39, 0.28) !important;
          opacity: 1 !important;
        }
      `}</style>
      )}
      {!isVilla && (
      <style jsx>{`
        @keyframes pulse-glow {
          0%, 100% {
            filter: ${storeConfig.theme.logoGlow};
            opacity: 1;
          }
          50% {
            filter: ${storeConfig.theme.logoGlow};
            opacity: 0.7;
          }
        }
      `}</style>
      )}

      {/* 単一ページ構成。院フォーム(kinmaq)は 評価→性別→良かったこと→期間→おすすめ */}
      {isSinglePage ? (
      <main className={isVilla ? "w-full space-y-7 mt-6" : "max-w-2xl mx-auto w-full px-0 sm:px-2 space-y-6 mt-4"}>
            {(() => {
              const labels = storeConfig.sectionLabels;
              const L = {
                rating: labels?.rating?.[language] ?? (language === "ja" ? "評価 ⭐" : "Rating ⭐"),
                gender: labels?.gender?.[language] ?? (language === "ja" ? "ご本人は？ 👤" : "You are? 👤"),
                ageBand: labels?.ageBand?.[language] ?? (language === "ja" ? "年代（任意）" : "Age range (optional)"),
                visitType: labels?.visitType?.[language] ?? (language === "ja" ? "どんな来店でしたか？ 🚶" : "What brought you in? 🚶"),
                keywords: labels?.keywords?.[language] ?? (language === "ja" ? "良かったポイント 🎯" : "What You Enjoyed 🎯"),
                companion: labels?.companion?.[language] ?? (language === "ja" ? "誰と来ましたか？ 👥" : "Who did you come with? 👥"),
                staffName: labels?.staffName?.[language] ?? (language === "ja" ? "推しスタッフ（いれば）" : "Favorite staff (if any)"),
              };
              const clinicOrder = storeId === "kinmaq-yokodai";
              const sectionTitle = isVilla
                ? "text-[1.35rem] font-medium leading-tight tracking-tight text-[#052424]"
                : "text-sm font-bold text-gray-300 uppercase tracking-wide";
              const toggleClass = isVilla
                ? "villa-chip w-full min-h-[52px] min-w-0 shrink flex items-center justify-center text-center !h-auto !whitespace-normal leading-snug !rounded-full !border-0 !shadow-none px-3.5 py-2.5 text-[15px] font-medium"
                : "w-full min-h-[52px] min-w-0 shrink flex items-center justify-center text-center bg-white/5 border border-white/10 data-[state=on]:border-teal-400/50 data-[state=on]:bg-teal-500/20 data-[state=on]:text-teal-200 text-gray-400 hover:text-white transition-all px-3 py-2.5 text-sm font-bold rounded-xl";

              const ratingSection = storeConfig.features.rating.enabled && (
                <section key="rating" className="space-y-2">
                  <h2 className={sectionTitle}>{L.rating}</h2>
                  <div className="flex gap-1 flex-wrap">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={String(star)}
                        onClick={() => {
                          if (isVilla && star !== rating) {
                            setReview("");
                            setCopied(false);
                            if (star >= 4) setConcern("");
                          }
                          setRating(star);
                        }}
                        className={isVilla
                          ? `p-1.5 ${rating >= star ? "text-[#002627]" : "text-[#d3dcd8]"}`
                          : `p-2 rounded-lg transition-all ${
                          rating >= star ? "text-amber-400 scale-105" : "text-gray-500 hover:text-amber-200"
                        }`}
                      >
                        <Star className="h-7 w-7" fill={rating >= star ? "currentColor" : "none"} />
                        {isVilla && <span className="mt-0.5 block text-[11px] leading-none">{star}</span>}
                      </button>
                    ))}
                  </div>
                </section>
              );

              const genderSection = storeConfig.features.gender.enabled && (
                <section key="gender" className="space-y-2">
                  <h2 className={sectionTitle}>{L.gender}</h2>
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <ToggleGroup type="single" value={gender} onValueChange={(value) => value && setGender(value)} className="contents">
                      {storeConfig.features.gender.options[language].map((option, index) => (
                        <ToggleGroupItem key={index} value={storeConfig.features.gender.options.ja[index]} className={toggleClass}>
                          {option}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </section>
              );

              const ageBandSection = storeConfig.features.ageBand?.enabled && (
                <section key="ageBand" className="space-y-2">
                  <h2 className={sectionTitle}>{L.ageBand}</h2>
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <ToggleGroup type="single" value={ageBand} onValueChange={(value) => setAgeBand(value)} className="contents">
                      {storeConfig.features.ageBand.options[language].map((option, index) => (
                        <ToggleGroupItem key={index} value={storeConfig.features.ageBand!.options.ja[index]} className={toggleClass}>
                          {option}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </section>
              );

              const visitTypeSection = storeConfig.features.visitType.enabled && (
                <section key="visitType" className="space-y-2">
                  <h2 className={sectionTitle}>{L.visitType}</h2>
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <ToggleGroup type="single" value={visitType} onValueChange={(value) => value && setVisitType(value)} className="contents">
                      {storeConfig.features.visitType.options[language].map((option, index) => (
                        <ToggleGroupItem key={index} value={storeConfig.features.visitType.options.ja[index]} className={toggleClass}>
                          {option}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </section>
              );

              const concernSection = isVilla && rating <= 3 && (
                <section key="concern" className="space-y-2">
                  <h2 className={sectionTitle}>
                    {language === "ja" ? "気になった点（任意）" : "Anything that could be better (optional)"}
                  </h2>
                  <textarea
                    value={concern}
                    onChange={(e) => setConcern(e.target.value)}
                    rows={3}
                    className="w-full rounded-2xl border-0 bg-[#f6fcf8] px-4 py-3 text-sm text-[#052424] outline-none placeholder:text-[#66716d]"
                    placeholder={language === "ja" ? "あればどうぞ" : "Optional"}
                  />
                </section>
              );

              const keywordsSection = storeConfig.features.keywords.enabled && (
                <section key="keywords" className="space-y-2">
                  <h2 className={sectionTitle}>{L.keywords}</h2>
                  {!isVilla && (
                    <p className="text-xs text-gray-400">
                      {language === "ja" ? "当てはまるものをいくつでも選べます（複数選択OK）" : "Select all that apply (multiple OK)"}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <ToggleGroup type="multiple" value={keywords} onValueChange={setKeywords} className="contents">
                      {storeConfig.features.keywords.options[language].map((keyword, index) => (
                        <ToggleGroupItem key={index} value={storeConfig.features.keywords.options.ja[index]} className={toggleClass}>
                          {keyword}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </section>
              );

              const companionSection = storeConfig.features.companion.enabled && (
                <section key="companion" className="space-y-2">
                  <h2 className={sectionTitle}>{L.companion}</h2>
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <ToggleGroup type="single" value={companion} onValueChange={(value) => value && setCompanion(value)} className="contents">
                      {storeConfig.features.companion.options[language].map((option, index) => (
                        <ToggleGroupItem key={index} value={storeConfig.features.companion.options.ja[index]} className={toggleClass}>
                          {option}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </section>
              );

              const staffSection = storeConfig.features.staffName.enabled && (
                <section key="staff" className="space-y-2">
                  <h2 className={sectionTitle}>{L.staffName}</h2>
                  <input
                    value={staff}
                    onChange={(e) => setStaff(e.target.value)}
                    placeholder={storeConfig.features.staffName.placeholder?.[language] ?? (language === "ja" ? "いれば教えてください" : "If any")}
                    className="w-full bg-white/5 border border-white/10 text-white placeholder:text-gray-500 px-3 py-2.5 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                  />
                </section>
              );

              return isVilla
                ? [ratingSection, genderSection, ageBandSection, concernSection, keywordsSection, companionSection]
                : clinicOrder
                ? [ratingSection, genderSection, keywordsSection, visitTypeSection, companionSection, staffSection]
                : [ratingSection, genderSection, visitTypeSection, keywordsSection, companionSection, staffSection];
            })()}

        <Button 
          onClick={handleGenerate} 
          disabled={loading || (isVilla ? rating < 1 : (storeConfig.features.keywords.enabled && keywords.length === 0))}
          className={isVilla
            ? "villa-cta w-full mt-1 h-14 rounded-full text-base font-semibold"
            : "w-full py-8 text-xl font-black rounded-2xl mt-6 transition-all active:scale-95 disabled:opacity-50 text-white shadow-lg"}
          style={isVilla
            ? { background: "#002627", color: "#f7ffff" }
            : {
            background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`,
            boxShadow: `0 0 20px ${storeConfig.theme.primaryColor}80`
          }}
        >
          {loading ? <Loader2 className="animate-spin mr-2 h-6 w-6" /> : isVilla ? null : <Sparkles className="mr-2 h-6 w-6" />}
          {isVilla
            ? (language === "ja" ? "下書きを作る" : "Make a draft")
            : (language === "ja" ? "口コミを自動作成 🪄" : "Generate Review 🪄")}
        </Button>

        {isVilla && (
          <div className="flex flex-col items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleOpenGoogleMaps}
              className="text-[15px] font-medium underline-offset-4 hover:underline"
              style={{ color: "#3f4f4a" }}
            >
              {language === "ja" ? "とばしてGoogleで書く" : "Skip and write on Google"}
            </button>
            {directContactVisible(storeConfig.directContact) && (
              <button
                type="button"
                onClick={handleDirectContact}
                className="text-[15px] font-medium underline-offset-4 hover:underline"
                style={{ color: "#3f4f4a" }}
              >
                {language === "ja" ? "お店に直接伝える" : "Tell the place directly"}
              </button>
            )}
          </div>
        )}

        {review && (
          <Card id="review-result" className={isVilla
            ? "!bg-[#f6fcf8] !text-[#052424] !border-0 !shadow-none rounded-[28px] !p-5 space-y-3 mt-2"
            : `p-4 space-y-3 mt-6 animate-in fade-in zoom-in duration-300 shadow-xl ${
            isCebuocto ? "bg-white/5 border-teal-500/30" : "bg-gray-900/90 border-cyan-500/50"
          }`}>
            <Textarea 
              value={review} 
              onChange={(e) => setReview(e.target.value)}
              className={isVilla
                ? "!bg-[#f6fcf8] !text-[#052424] !border-[#d3dcd8] min-h-[100px] text-sm leading-relaxed p-3 !rounded-2xl shadow-none focus-visible:!ring-0"
                : `bg-black/30 border text-white min-h-[100px] text-sm leading-relaxed p-3 rounded-xl outline-none focus:ring-2 ${isCebuocto ? "border-teal-500/20 focus:ring-teal-500" : "border-gray-700 focus:ring-cyan-500"}`}
            />
            <div className={isVilla
              ? "rounded-2xl px-4 py-3 text-[14px] leading-relaxed text-[#3f4f4a]"
              : `rounded-xl p-2.5 text-xs ${isCebuocto ? "bg-teal-500/10 border border-teal-500/30 text-gray-300" : "bg-cyan-500/10 border border-cyan-500/30 text-gray-300"}`}
              style={isVilla ? { background: "#d3dcd8" } : undefined}
            >
              {isVilla
                ? (language === "ja"
                  ? "1. コピー → 2. Googleで星を選ぶ → 3. 入力欄を長押しして貼り付け"
                  : "1. Copy → 2. Pick stars on Google → 3. Long-press the box and paste")
                : (language === "ja" ? "①コピー → ②Googleマップで投稿 → ③ペースト" : "①Copy → ②Open Google Maps → ③Paste")}
            </div>
            <div className="grid grid-cols-1 gap-3">
              {isVilla ? (
                <>
                  <Button
                    onClick={handleCopyAndOpenGoogle}
                    className="villa-cta w-full h-14 rounded-full text-base font-semibold"
                    style={{ background: copied ? "#a8d551" : "#002627", color: copied ? "#052424" : "#f7ffff" }}
                  >
                    <ExternalLink className="mr-2 h-5 w-5" />
                    {copied
                      ? (language === "ja" ? "コピー済み・Googleを開きました" : "Copied · Google opened")
                      : (language === "ja" ? "コピーしてGoogleマップを開く" : "Copy and open Google Maps")}
                  </Button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="text-[15px] font-medium underline-offset-4 hover:underline"
                    style={{ color: "#3f4f4a" }}
                  >
                    {language === "ja" ? "コピーだけする" : "Copy only"}
                  </button>
                  {directContactVisible(storeConfig.directContact) && (
                    <button
                      type="button"
                      onClick={handleDirectContact}
                      className="text-[15px] font-medium underline-offset-4 hover:underline"
                      style={{ color: "#3f4f4a" }}
                    >
                      {language === "ja" ? "お店に直接伝える" : "Tell the place directly"}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <Button
                    onClick={handleCopy}
                    className={`w-full py-6 text-lg font-bold rounded-xl shadow-lg ${copied ? "bg-green-600 text-white" : "text-white"}`}
                    style={copied ? undefined : { background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})` }}
                  >
                    {copied ? <><Copy className="mr-2 h-5 w-5 inline" />{language === "ja" ? "✅ コピー完了" : "✅ Copied"}</> : <><Copy className="mr-2 h-5 w-5 inline" />{language === "ja" ? "① コピー 📋" : "① Copy 📋"}</>}
                  </Button>
                  <Button onClick={handleOpenGoogleMaps} disabled={!copied} className={`w-full py-6 text-lg font-bold rounded-xl shadow-lg ${copied ? "bg-white text-slate-800 hover:bg-gray-100" : "bg-gray-700 text-gray-400 cursor-not-allowed"}`}>
                    <ExternalLink className="mr-2 h-5 w-5" /> {language === "ja" ? "② Googleマップで投稿 🚀" : "② Post on Google Maps 🚀"}
                  </Button>
                </>
              )}
            </div>
          </Card>
        )}
      </main>
      ) : (
      <main className="max-w-2xl mx-auto space-y-6 mt-8">
        {/* 1. 星評価 */}
        {storeConfig.features.rating.enabled && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold border-l-4 border-purple-500 pl-2">
              {language === "ja" ? "1. 評価を選んでください ⭐" : "1. Select Rating ⭐"}
            </h2>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  className={`p-3 rounded-lg transition-all ${
                    rating >= star
                      ? "text-yellow-400 scale-110"
                      : "text-gray-600 hover:text-yellow-200"
                  }`}
                >
                  <Star className="h-8 w-8" fill={rating >= star ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 2. ご本人は？（性別） */}
        {storeConfig.features.gender.enabled && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold border-l-4 border-purple-500 pl-2">
              {language === "ja" ? "2. ご本人は？ 👤" : "2. You are? 👤"}
            </h2>
            <div className="grid grid-cols-2 gap-3 w-full">
              <ToggleGroup
                type="single"
                value={gender}
                onValueChange={(value) => value && setGender(value)}
                className="contents"
              >
                {storeConfig.features.gender.options[language].map((option, index) => (
                  <ToggleGroupItem
                    key={index}
                    value={storeConfig.features.gender.options.ja[index]}
                    className="w-full min-h-[52px] flex items-center justify-center text-center bg-gray-900 border border-gray-800 data-[state=on]:bg-gradient-to-r data-[state=on]:from-cyan-500 data-[state=on]:to-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white transition-all px-4 py-3 text-sm font-bold rounded-xl"
                  >
                    {option}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </section>
        )}

        {/* 3. どんな来店でしたか？ */}
        {storeConfig.features.visitType.enabled && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold border-l-4 border-purple-500 pl-2">
              {language === "ja" ? "3. どんな来店でしたか？ 🚶" : "3. What brought you in? 🚶"}
            </h2>
            <div className="grid grid-cols-2 gap-3 w-full">
              <ToggleGroup
                type="single"
                value={visitType}
                onValueChange={(value) => value && setVisitType(value)}
                className="contents"
              >
                {storeConfig.features.visitType.options[language].map((option, index) => (
                  <ToggleGroupItem
                    key={index}
                    value={storeConfig.features.visitType.options.ja[index]}
                    className="w-full min-h-[52px] flex items-center justify-center text-center bg-gray-900 border border-gray-800 data-[state=on]:bg-gradient-to-r data-[state=on]:from-cyan-500 data-[state=on]:to-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white transition-all px-4 py-3 text-sm font-bold rounded-xl"
                  >
                    {option}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </section>
        )}

        {/* 4. 良かったポイント */}
        {storeConfig.features.keywords.enabled && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold border-l-4 border-purple-500 pl-2">
              {language === "ja" ? "4. 良かったポイントを選んでください 🎯" : "4. Select What You Enjoyed 🎯"}
            </h2>
            <p className="text-sm text-gray-400">
              {language === "ja" ? "当てはまるものをいくつでも選べます（複数選択OK）" : "Select all that apply (multiple OK)"}
            </p>
            <div className="grid grid-cols-2 gap-3 w-full">
              <ToggleGroup
                type="multiple"
                value={keywords}
                onValueChange={setKeywords}
                className="contents"
              >
                {storeConfig.features.keywords.options[language].map((keyword, index) => (
                  <ToggleGroupItem
                    key={index}
                    value={storeConfig.features.keywords.options.ja[index]}
                    className="w-full min-h-[52px] flex items-center justify-center text-center bg-gray-900 border border-gray-800 data-[state=on]:bg-gradient-to-r data-[state=on]:from-cyan-500 data-[state=on]:to-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white transition-all px-4 py-3 text-sm font-bold rounded-xl"
                  >
                    {keyword}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </section>
        )}

        {/* 5. 誰と来たか */}
        {storeConfig.features.companion.enabled && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold border-l-4 border-purple-500 pl-2">
              {language === "ja" ? "5. 誰と来ましたか？ 👥" : "5. Who did you come with? 👥"}
            </h2>
            <div className="grid grid-cols-2 gap-3 w-full">
              <ToggleGroup
                type="single"
                value={companion}
                onValueChange={(value) => value && setCompanion(value)}
                className="contents"
              >
                {storeConfig.features.companion.options[language].map((option, index) => (
                  <ToggleGroupItem
                    key={index}
                    value={storeConfig.features.companion.options.ja[index]}
                    className="w-full min-h-[52px] flex items-center justify-center text-center bg-gray-900 border border-gray-800 data-[state=on]:bg-gradient-to-r data-[state=on]:from-cyan-500 data-[state=on]:to-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white transition-all px-4 py-3 text-sm font-bold rounded-xl"
                  >
                    {option}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          </section>
        )}

        {/* 6. 推しスタッフ（いれば） */}
        {storeConfig.features.staffName.enabled && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold border-l-4 border-purple-500 pl-2">
              {language === "ja" ? "6. 推しスタッフ（いれば）" : "6. Favorite staff (if any)"}
            </h2>
            <input
              className="w-full bg-gray-900 border border-gray-800 text-white p-4 rounded-xl focus:ring-2 focus:ring-purple-500 outline-none placeholder:text-gray-600"
              placeholder={storeConfig.features.staffName.placeholder[language]}
              value={staff}
              onChange={(e) => setStaff(e.target.value)}
            />
          </section>
        )}

        {/* 7. 生成ボタン */}
        <Button 
          onClick={handleGenerate} 
          disabled={loading || (storeConfig.features.keywords.enabled && keywords.length === 0)}
          className="w-full py-8 text-xl font-black rounded-2xl shadow-lg transition-all active:scale-95 disabled:opacity-50 text-white"
          style={{
            background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`,
            boxShadow: `0 0 20px ${storeConfig.theme.primaryColor}80`
          }}
        >
          {loading ? <Loader2 className="animate-spin mr-2 h-6 w-6" /> : <Sparkles className="mr-2 h-6 w-6" />}
          {language === "ja" ? "口コミを自動作成 🪄" : "Generate Review 🪄"}
        </Button>

        {/* 8. 結果表示エリア */}
        {review && (
          <Card id="review-result" className="p-4 bg-gray-900/90 border-cyan-500/50 space-y-4 animate-in fade-in zoom-in duration-300 shadow-lg">
            <Textarea 
              value={review} 
              onChange={(e) => setReview(e.target.value)}
              className="bg-black/50 border-gray-700 text-white h-32 text-base leading-relaxed p-3 rounded-lg focus:ring-cyan-500"
            />
            
            {/* ステップ表示 */}
            <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-3 text-sm">
              <div className="font-bold mb-2 text-cyan-400">
                {language === "ja" ? "📋 投稿手順" : "📋 How to Post"}
              </div>
              <div className="space-y-1 text-gray-300">
                <div>{language === "ja" ? "① 下の「コピー」ボタンをタップ" : "① Tap 'Copy' button below"}</div>
                <div>{language === "ja" ? "② 「Googleマップで投稿」ボタンをタップ" : "② Tap 'Post on Google Maps'"}</div>
                <div>{language === "ja" ? "③ 口コミ入力欄を長押し → ペースト" : "③ Long press review field → Paste"}</div>
              </div>
            </div>

            {/* ボタンを2つに分割 */}
            <div className="grid grid-cols-1 gap-3">
              <Button 
                onClick={handleCopy} 
                className={`w-full py-6 text-lg font-bold rounded-xl shadow-lg transition-all ${
                  copied 
                    ? "bg-green-500 text-white hover:bg-green-600" 
                    : "bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:opacity-90"
                }`}
              >
                {copied ? (
                  <>
                    <Copy className="mr-2 h-5 w-5" /> 
                    {language === "ja" ? "✅ コピー完了！" : "✅ Copied!"}
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-5 w-5" /> 
                    {language === "ja" ? "① 口コミをコピー 📋" : "① Copy Review 📋"}
                  </>
                )}
              </Button>

              <Button 
                onClick={handleOpenGoogleMaps}
                disabled={!copied}
                className={`w-full py-6 text-lg font-bold rounded-xl shadow-lg transition-all ${
                  copied
                    ? "bg-white text-black hover:bg-gray-200"
                    : "bg-gray-700 text-gray-400 cursor-not-allowed"
                }`}
              >
                <ExternalLink className="mr-2 h-5 w-5" /> 
                {language === "ja" ? "② Googleマップで投稿 🚀" : "② Post on Google Maps 🚀"}
              </Button>
            </div>

            {!copied && (
              <div className="text-xs text-gray-500 text-center">
                {language === "ja" 
                  ? "💡 まず「コピー」ボタンを押してください"
                  : "💡 Please tap 'Copy' button first"
                }
              </div>
            )}
          </Card>
        )}
      </main>
      )}
    </div>
    </div>
  );
}
