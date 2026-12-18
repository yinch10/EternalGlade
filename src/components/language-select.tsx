"use client";

import type { Language } from "@/lib/i18n";

type Props = {
  language: Language;
  onChange?: (language: Language) => void;
};

export default function LanguageSelect({ language, onChange }: Props) {
  function change(value: string) {
    const next = value === "en" ? "en" : "zh";
    document.cookie = `eg_language=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = next === "en" ? "en" : "zh-CN";
    if (onChange) onChange(next);
    else window.location.reload();
  }

  return (
    <label className="fixed left-5 top-5 z-50">
      <span className="sr-only">{language === "en" ? "Language" : "语言"}</span>
      <select
        aria-label={language === "en" ? "Language" : "语言"}
        value={language}
        onChange={(event) => change(event.target.value)}
        className="rounded-lg border border-[#EAC477]/50 bg-[#293447] px-3 py-2 text-sm text-[#F4E8D1]"
      >
        <option value="zh">简体中文</option>
        <option value="en">English</option>
      </select>
    </label>
  );
}
