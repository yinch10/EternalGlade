
"use client";

import Image from "next/image";
import Link from "next/link";
import LanguageSelect from "@/components/language-select";
import { translate } from "@/lib/i18n";
import { usePublicLanguage } from "@/lib/i18n/client";

export default function Home() {
  const [language, setLanguage] = usePublicLanguage();
  const t = (zh: string, en: string) => translate(language, zh, en);
  return (
    <main lang={language === "en" ? "en" : "zh-CN"} className="relative flex min-h-screen flex-col items-center justify-center bg-[#202B40] px-6 py-12 text-center">

      <LanguageSelect language={language} onChange={setLanguage} />

      <Image
        src="/assets/brand/logo_full.png"
        alt={t("EternalGlade 永恒之境", "EternalGlade")}
        width={420}
        height={420}
        priority
        className="h-auto w-[320px] max-w-full md:w-[420px]"
      />

      <h1 className="mt-6 font-serif text-2xl text-[#EAC477]">
        {t("欢迎，旅者。", "Welcome, Wayfarer.")}
      </h1>

      <p className="mt-3 text-[#F4E8D1]">
        {language === "zh" ? "Welcome, Wayfarer." : "欢迎你，旅者。"}
      </p>

      <p className="mt-4 max-w-md leading-relaxed text-[#C4D49A]">
        {t("在这片属于你的森林中，每一次微小的努力，都将成为成长的星辉。", "In this forest of your own, every small effort becomes a spark of growth.")}
      </p>

      <div className="mt-8 flex w-full max-w-xs flex-col gap-4">

        <Link
          href="/register"
          className="rounded-xl border border-[#EAC477] bg-[#365B48] px-8 py-4 text-lg text-[#F4E8D1] transition-colors hover:bg-[#527D49]"
        >
          {t("开启我的冒险", "Begin My Adventure")}
        </Link>

        <Link
          href="/login"
          className="rounded-xl border border-[#EAC477] px-8 py-4 text-lg text-[#EAC477] transition-colors hover:bg-[#293447]"
        >
          {t("继续我的冒险", "Continue My Adventure")}
        </Link>

      </div>

      <footer className="mt-12 text-xs text-[#84A86B]">
        EternalGlade · Version 0.0.4
      </footer>

    </main>
  );
}
