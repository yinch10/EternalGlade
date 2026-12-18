
import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCookieLanguage } from "@/lib/i18n/server";
import { getLocale, translate } from "@/lib/i18n";
import LanguageSelect from "@/components/language-select";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

async function AuthResult({ searchParams }: Props) {
  const language = await getCookieLanguage();
  const t = (zh: string, en: string) => translate(language, zh, en);
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const verified =
    !params.error && Boolean(user?.email_confirmed_at);

  return (
    <section lang={getLocale(language)} className="w-full max-w-md rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-8 text-center text-[#594637]">

      <span className="text-6xl text-[#365B48]">
        {verified ? "✦" : "!"}
      </span>

      <h1 className="mt-6 font-serif text-3xl font-semibold">
        {verified ? t("邮箱验证成功", "Email Verified") : t("验证未完成", "Verification Incomplete")}
      </h1>

      <p className="mt-4 leading-relaxed">
        {verified
          ? t("欢迎你，旅者。属于你的冒险即将开始。", "Welcome, Wayfarer. Your adventure is about to begin.")
          : t("验证链接可能已经过期或被使用。请检查邮箱验证状态。", "This verification link may have expired or already been used. Check your email verification status.")}
      </p>

      <Link
        href={verified ? "/" : "/register"}
        className="mt-8 block rounded-xl bg-[#365B48] px-6 py-3 text-[#F4E8D1] hover:bg-[#527D49]"
      >
        {verified ? t("返回首页", "Home") : t("返回注册页面", "Back to Registration")}
      </Link>

    </section>
  );
}

export default function AuthResultPage({
  searchParams,
}: Props) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#202B40] p-6">
      <Suspense fallback={<p className="text-[#EAC477]">Checking email verification... / 正在检查邮箱验证状态...</p>}>
        <AuthResultLayout searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AuthResultLayout({ searchParams }: Props) {
  const language = await getCookieLanguage();
  const t = (zh: string, en: string) => translate(language, zh, en);
  return (
    <div lang={getLocale(language)} className="flex min-h-screen flex-col items-center justify-center p-6">

      <LanguageSelect language={language} />

      <Suspense fallback={<p className="text-[#EAC477]">{t("正在检查邮箱验证状态...", "Checking email verification...")}</p>}>
        <AuthResult searchParams={searchParams} />
      </Suspense>

      <p className="mt-8 italic text-[#84A86B]">
        {t("人生，就是你最伟大的冒险。", "Life is your greatest adventure.")}
      </p>

    </div>
  );
}
