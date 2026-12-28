"use client";

import { useState, useEffect } from "react";
import { getStoreConfig, StoreConfig } from "./store";
import { generateReview } from "./actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Loader2, Copy, ExternalLink, Sparkles, Star } from "lucide-react";
import imuaStyles from "./imua.module.css";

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

function isImuaStore(storeId: string) {
  return storeId === "burgers-time-imua";
}

export default function StoreReviewBooster() {
  const storeId = "burgers-time-imua" as string;

  const [storeConfig, setStoreConfig] = useState<StoreConfig | null>(null);
  const [language, setLanguage] = useState<"ja" | "en">("ja");
  const [rating, setRating] = useState(5);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [staff, setStaff] = useState("");
  const [companion, setCompanion] = useState("");
  const [gender, setGender] = useState("");
  const [visitType, setVisitType] = useState("");
  const [review, setReview] = useState("");
  const [imuaError, setImuaError] = useState("");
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
    if (config.reviewMode === "neutral-invite") return;

    if (!isImuaStore(storeId)) setRating(config.features.rating.default);

    // デフォルト値を設定
    if (config.features.companion.enabled) {
      if (!isImuaStore(storeId) || !companion) setCompanion(config.features.companion.options.ja[0]);
    }
    if (config.features.gender.enabled) {
      setGender(config.features.gender.options.ja[0]);
    }
    if (config.features.visitType.enabled) {
      if (!isImuaStore(storeId) || !visitType) setVisitType(config.features.visitType.options.ja[0]);
    }
  }, [storeId, language]);

  // IMUAへ戻った時はフォームの初期値を復元する。言語切替では選択値を変えない。
  useEffect(() => {
    if (storeId !== "burgers-time-imua") return;
    const config = getStoreConfig(storeId);
    if (!config) return;
    setRating(5);
    setKeywords([]);
    setCompanion(config.features.companion.options.ja[0] ?? "");
    setVisitType(config.features.visitType.options.ja[0] ?? "");
    setStaff("");
    setGender("");
  }, [storeId]);

  // クライアントIDを初期化
  useEffect(() => {
    if (storeId && getStoreConfig(storeId)?.reviewMode !== "neutral-invite") {
      setClientId(getClientId(storeId));
    }
  }, [storeId]);

  // レビュー生成
  const handleGenerate = async () => {
    if (!storeConfig) return;
    if (storeId === "burgers-time-imua") setCopied(false);
    if (storeId === "burgers-time-imua") setImuaError("");
    setLoading(true);
    if (storeId !== "burgers-time-imua") setReview("");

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
        storeId  // 店舗IDを渡す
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

      if (storeId === "burgers-time-imua") setImuaError(errorMsg);
      else alert(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // コピー専用関数
  const handleCopy = async () => {
    if (storeId === "burgers-time-imua") setImuaError("");
    let copySuccess = false;

    try {
      await navigator.clipboard.writeText(review);
      copySuccess = true;
    } catch (err) {
      const textArea = document.createElement('textarea');
      textArea.value = review;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        copySuccess = document.execCommand('copy');
      } catch (err2) {
        console.error('コピー失敗:', err2);
      }
      document.body.removeChild(textArea);
    }

    if (copySuccess) {
      setCopied(true);
      if (storeId !== "burgers-time-imua") setTimeout(() => setCopied(false), 3000);
    } else {
      const msg = language === "ja"
        ? "⚠️ コピーに失敗しました。\n\n上のテキストを長押しして手動でコピーしてください。"
        : "⚠️ Copy failed.\n\nPlease long press the text above to copy manually.";
      if (storeId === "burgers-time-imua") setImuaError(msg);
      else alert(msg);
    }
  };

  // Googleマップを開く専用関数
  const handleOpenGoogleMaps = () => {
    if (storeConfig) {
      window.open(storeConfig.googleMapsUrl, "_blank");
    }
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
  const isBarvelHonten = storeId === "barvel";
  const isImua = storeId === "burgers-time-imua";
  const imuaLabelClass = isImua ? imuaStyles.label : "text-sm font-bold text-gray-300 uppercase tracking-wide";
  const chipClass = isImua
    ? "w-full h-auto min-h-[52px] min-w-0 shrink whitespace-normal leading-snug flex items-center justify-center text-center bg-[#FFF8EA] border border-[#E4D3B0] text-[#1A1A1A] data-[state=on]:border-[#111111] data-[state=on]:bg-[#111111] data-[state=on]:text-[#F6E7C1] hover:border-[#E31C23] transition-all px-3 py-2.5 text-sm font-bold rounded-xl"
    : "w-full min-h-[52px] min-w-0 shrink flex items-center justify-center text-center bg-white/5 border border-white/10 data-[state=on]:border-teal-400/50 data-[state=on]:bg-teal-500/20 data-[state=on]:text-teal-200 text-gray-400 hover:text-white transition-all px-3 py-2.5 text-sm font-bold rounded-xl";

  const visitTypeTitleJa = isBarvelHonten ? "お住まいは？ 🏠" : "どんな来店でしたか？ 🚶";
  const visitTypeTitleEn = isBarvelHonten ? "Where do you live? 🏠" : "What brought you in? 🚶";

  return (
    /* 下余白: base + safe-area。pb のみ変更のため max-w / grid 列数には影響しない */
    <div
      className={isImua
        ? `${imuaStyles.page} min-h-dvh font-sans`
        : `min-h-dvh text-white font-sans pt-4 px-4 ${
        isSinglePage
          ? "pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]"
          : "pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]"
      } ${
        isCebuocto
          ? "bg-gradient-to-b from-slate-900 via-teal-950/30 to-slate-900 selection:bg-teal-500/50"
          : "bg-black selection:bg-cyan-500"
      }`}
    >
      <div
        className={isImua
          ? `${imuaStyles.shell} mx-auto min-h-dvh w-full max-w-[430px] px-5 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))]`
          : "contents"}
      >
      {/* ヘッダーエリア */}
      <header className={`${isImua ? imuaStyles.header : "text-center animate-in slide-in-from-top duration-500"} ${isSinglePage ? "py-3" : "py-6"}`}>
        {/* 横長ロゴは max-w-full でビューポート外へはみ出さない */}
        <div className={`${isImua ? imuaStyles.brand : "relative flex w-full max-w-full items-center justify-center px-1 h-20"}`}>
          <img
            src={storeConfig.logoPath}
            alt={storeConfig.name}
            className={isImua
              ? imuaStyles.logo
              : "h-20 max-h-20 w-auto max-w-full object-contain mx-auto animate-pulse-glow"}
            style={isImua ? undefined : {
              filter: storeConfig.theme.logoGlow,
              animation: 'pulse-glow 2s ease-in-out infinite'
            }}
          />
          {isImua && <span className={imuaStyles.storeName}>BURGER&apos;S TIME<br />IMUA</span>}
        </div>

        {/* 言語切り替え */}
        <div className={`${isImua ? imuaStyles.language : "flex justify-center gap-2"} ${isImua ? "" : isSinglePage ? "mt-2" : "mt-4"}`}>
          <button
            onClick={() => setLanguage("ja")}
            className={`${isImua ? imuaStyles.languageButton : "rounded-lg font-bold transition-all"} ${
              language === "ja" ? "text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            } ${isSinglePage ? "px-4 py-1.5 text-sm" : "px-6 py-2"}`}
            style={!isImua && language === "ja" ? {
              background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`
            } : undefined}
          >
            {isImua ? "日本語" : "🇯🇵 日本語"}
          </button>
          <button
            onClick={() => setLanguage("en")}
            className={`${isImua ? imuaStyles.languageButton : "rounded-lg font-bold transition-all"} ${
              language === "en" ? "text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            } ${isSinglePage ? "px-4 py-1.5 text-sm" : "px-6 py-2"}`}
            style={!isImua && language === "en" ? {
              background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`
            } : undefined}
          >
            {isImua ? "English" : "🌐 English"}
          </button>
        </div>
      </header>

      {!isImua && <style jsx>{`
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
      `}</style>}

      {/* 単一ページ構成（良かったポイントは2×2デフォルト）順序: 評価→ご本人は？→来店タイプ→良かったポイント→誰と→推しスタッフ */}
      {isSinglePage ? (
      <main className={`${isImua ? imuaStyles.main : "max-w-2xl mx-auto w-full px-0 sm:px-2 space-y-6 mt-4"}`}>
            {storeConfig.features.rating.enabled && (
              <section className="space-y-2">
                <h2 className={imuaLabelClass}>
                  {language === "ja" ? (isImua ? "評価" : "評価 ⭐") : (isImua ? "Rating" : "Rating ⭐")}
                </h2>
                <div className="flex gap-1 flex-wrap">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setRating(star)}
                      aria-label={isImua ? (language === "ja" ? `${star}つ星` : `${star} stars`) : undefined}
                      className={`${isImua ? imuaStyles.star : "p-2 rounded-lg transition-all"} ${
                        rating >= star ? "text-amber-400 scale-105" : "text-gray-500 hover:text-amber-200"
                      }`}
                    >
                      <Star className="h-7 w-7" fill={rating >= star ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </section>
            )}
            {storeConfig.features.gender.enabled && (
              <section className="space-y-2">
                <h2 className={imuaLabelClass}>
                  {language === "ja" ? "ご本人は？ 👤" : "You are? 👤"}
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
                        className={chipClass}
                      >
                        {option}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              </section>
            )}
            {storeConfig.features.visitType.enabled && (
              <section className="space-y-2">
                <h2 className={imuaLabelClass}>
                  {isImua ? (language === "ja" ? "来店タイプ" : "Visit type") : (language === "ja" ? visitTypeTitleJa : visitTypeTitleEn)}
                </h2>
                <div className={`${isImua ? imuaStyles.visitList : "grid grid-cols-2 gap-3 w-full"}`}>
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
                        className={isImua ? imuaStyles.segment : chipClass}
                      >
                        {option}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              </section>
            )}
            {storeConfig.features.keywords.enabled && (
              <section className="space-y-2">
                <h2 className={imuaLabelClass}>
                  {language === "ja" ? (isImua ? "良かったポイント" : "良かったポイント 🎯") : (isImua ? "What you enjoyed" : "What You Enjoyed 🎯")}
                </h2>
                <p className={`text-xs ${isImua ? "text-[#5C5346]" : "text-gray-400"}`}>
                  {language === "ja" ? "当てはまるものをいくつでも選べます（複数選択OK）" : "Select all that apply (multiple OK)"}
                </p>
                <div className={`${isImua ? imuaStyles.choiceList : "grid grid-cols-2 gap-3 w-full"}`}>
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
                        className={isImua ? imuaStyles.choice : chipClass}
                      >
                        {keyword}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              </section>
            )}
            {storeConfig.features.companion.enabled && (
              <section className="space-y-2">
                <h2 className={imuaLabelClass}>
                  {language === "ja" ? (isImua ? "誰と来ましたか？" : "誰と来ましたか？ 👥") : (isImua ? "Who did you come with?" : "Who did you come with? 👥")}
                </h2>
                <div className={`${isImua ? imuaStyles.companionList : "grid grid-cols-2 gap-3 w-full"}`}>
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
                        className={isImua ? imuaStyles.segment : chipClass}
                      >
                        {option}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              </section>
            )}
            {storeConfig.features.staffName.enabled && (
              <section className="space-y-2">
                <h2 className={imuaLabelClass}>
                  {language === "ja" ? "推しスタッフ（いれば）" : "Favorite staff (if any)"}
                </h2>
                <input
                  value={staff}
                  onChange={(e) => setStaff(e.target.value)}
                  placeholder={storeConfig.features.staffName.placeholder?.[language] ?? (language === "ja" ? "いれば教えてください" : "If any")}
                  className="w-full bg-white/5 border border-white/10 text-white placeholder:text-gray-500 px-3 py-2.5 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none"
                />
              </section>
            )}

        <Button
          onClick={handleGenerate}
          disabled={loading || (storeConfig.features.keywords.enabled && keywords.length === 0)}
          className={`${isImua ? imuaStyles.generate : "w-full py-8 text-xl font-black rounded-2xl mt-6 transition-all active:scale-95 disabled:opacity-50 text-white shadow-lg"}`}
          style={isImua ? undefined : {
            background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})`,
            boxShadow: `0 0 20px ${storeConfig.theme.primaryColor}80`
          }}
        >
          {loading ? <Loader2 className="animate-spin mr-2 h-6 w-6" /> : isImua ? null : <Sparkles className="mr-2 h-6 w-6" />}
          {language === "ja" ? (isImua ? "口コミを作成" : "口コミを自動作成 🪄") : (isImua ? "Generate review" : "Generate Review 🪄")}
        </Button>

        {(review || (isImua && imuaError)) && (
          <Card id="review-result" className={`${isImua ? imuaStyles.result : "p-4 space-y-3 mt-6 animate-in fade-in zoom-in duration-300 shadow-xl"} ${
            isImua ? "bg-[#FFF8EA] border-[#E4D3B0] text-[#1A1A1A]" : isCebuocto ? "bg-white/5 border-teal-500/30" : "bg-gray-900/90 border-cyan-500/50"
          }`}>
            {isImua && imuaError && <p className={imuaStyles.error} role="alert">{imuaError}</p>}
            {review && <>
            {isImua && <label className={imuaStyles.draftLabel} htmlFor="imua-review-draft">{language === "ja" ? "編集できる下書き" : "Editable draft"}</label>}
            <Textarea
              id={isImua ? "imua-review-draft" : undefined}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              className={`min-h-[100px] text-sm leading-relaxed p-3 rounded-xl outline-none focus:ring-2 ${isImua ? "bg-white border-[#E4D3B0] text-[#1A1A1A] focus:ring-[#E31C23]" : isCebuocto ? "bg-black/30 border border-teal-500/20 text-white focus:ring-teal-500" : "bg-black/30 border border-gray-700 text-white focus:ring-cyan-500"}`}
            />
            <div className={`${isImua ? imuaStyles.instructions : "rounded-xl p-2.5 text-xs"}`}>
              {isImua
                ? language === "ja" ? "コピー → Googleマップを開く → レビュー欄を長押しして貼り付け" : "Copy → Open Google Maps → Long-press the review field and paste"
                : language === "ja" ? "①コピー → ②Googleマップで投稿 → ③ペースト" : "①Copy → ②Open Google Maps → ③Paste"}
            </div>
            <div className="grid grid-cols-1 gap-3">
              <Button
                onClick={handleCopy}
                className={`${isImua ? imuaStyles.copyButton : "w-full py-6 text-lg font-bold rounded-xl shadow-lg"} ${copied ? "bg-green-600 text-white" : "text-white"}`}
                style={!isImua && !copied ? { background: `linear-gradient(to right, ${storeConfig.theme.primaryColor}, ${storeConfig.theme.secondaryColor})` } : undefined}
              >
                {isImua
                  ? copied ? <><Copy className="mr-2 h-5 w-5 inline" />{language === "ja" ? "コピーしました" : "Copied"}</> : <><Copy className="mr-2 h-5 w-5 inline" />{language === "ja" ? "口コミをコピー" : "Copy review"}</>
                  : copied ? <><Copy className="mr-2 h-5 w-5 inline" />{language === "ja" ? "✅ コピー完了" : "✅ Copied"}</> : <><Copy className="mr-2 h-5 w-5 inline" />{language === "ja" ? "① コピー 📋" : "① Copy 📋"}</>}
              </Button>
              <Button onClick={handleOpenGoogleMaps} disabled={!copied} className={`${isImua ? imuaStyles.mapsButton : "w-full py-6 text-lg font-bold rounded-xl shadow-lg"} ${copied ? "bg-white text-slate-800 hover:bg-gray-100" : "bg-gray-700 text-gray-400 cursor-not-allowed"}`}>
                <ExternalLink className="mr-2 h-5 w-5" /> {isImua
                  ? language === "ja" ? "Googleマップを開く" : "Open Google Maps"
                  : language === "ja" ? "② Googleマップで投稿 🚀" : "② Post on Google Maps 🚀"}
              </Button>
            </div>
            </>}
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
              {language === "ja" ? `3. ${visitTypeTitleJa}` : `3. ${visitTypeTitleEn}`}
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
