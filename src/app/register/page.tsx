
"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { translate } from "@/lib/i18n";
import { usePublicLanguage } from "@/lib/i18n/client";
import LanguageSelect from "@/components/language-select";

export default function RegisterPage() {
  const [language, setLanguage] = usePublicLanguage();
  const t = (zh: string, en: string) => translate(language, zh, en);
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (!nickname.trim()) {
      setError(t("请输入你的旅者昵称。", "Enter your wayfarer nickname."));
      return;
    }

    if (password.length < 8) {
      setError(t("密码至少需要8个字符。", "Password must be at least 8 characters."));
      return;
    }

    if (password !== confirmPassword) {
      setError(t("两次输入的密码不一致。", "The passwords do not match."));
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            nickname: nickname.trim(),
            preferred_language: language,
          },
        },
      });

      if (authError) {
        if (authError.code === "over_email_send_rate_limit") {
          setError(t("邮件发送次数已达上限，请稍后再试。", "The email sending limit has been reached. Try again later."));
        } else {
          setError(t("暂时无法完成注册，请检查资料或稍后重试。", "Unable to register right now. Check your details or try again later."));
        }
        return;
      }

      setSuccess(true);
      setPassword("");
      setConfirmPassword("");

    } catch {
      setError(t("连接失败，请稍后重试。", "Connection failed. Please try again."));
    } finally {
      setLoading(false);
    }
  }
  

  const inputStyle =
    "w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3 text-[#594637] outline-none focus:ring-2 focus:ring-[#84A86B]";

  return (
    <main lang={language === "en" ? "en" : "zh-CN"} className="flex min-h-screen flex-col items-center justify-center bg-[#202B40] px-6 py-12">

      <LanguageSelect language={language} onChange={setLanguage} />

      <Image
        src="/assets/brand/logo_icon.png"
        alt="EternalGlade"
        width={80}
        height={80}
      />

      <h1 className="mt-4 font-serif text-3xl text-[#EAC477]">
        {t("开启你的冒险", "Begin Your Adventure")}
      </h1>

      <p className="mt-2 text-[#F4E8D1]">
        {language === "zh" ? "Begin Your Adventure" : "开启属于你的冒险旅程"}
      </p>

      <section className="mt-8 w-full max-w-md rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-8 text-[#594637] shadow-xl">

        {success ? (
          <div className="space-y-4 text-center" role="status">

            <span className="text-5xl text-[#365B48]">✦</span>

            <h2 className="text-2xl font-semibold">
              {t("冒险即将开始", "Your Adventure Is About to Begin")}
            </h2>

            <p className="leading-relaxed">
              {t("如果注册成功，你将收到一封邮箱验证邮件。请检查你的收件箱及垃圾邮件文件夹。", "If registration succeeds, you will receive a verification email. Check your inbox and spam folder.")}
            </p>

            <Link
              href="/"
              className="block rounded-lg bg-[#365B48] px-4 py-3 text-[#F4E8D1]"
            >
              {t("返回首页", "Home")}
            </Link>

          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-5">

            <h2 className="text-center font-serif text-2xl font-semibold">
              {t("创建旅者账户", "Create Your Account")}
            </h2>

            <div>
              <label htmlFor="nickname" className="mb-2 block text-sm font-medium">
                {t("旅者昵称", "Nickname")}
              </label>
              <input
                id="nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder={t("你的冒险者名字", "Your adventurer name")}
                autoComplete="nickname"
                maxLength={30}
                required
                className={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium">
                {t("电子邮箱", "Email")}
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-medium">
                {t("密码", "Password")}
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("至少8个字符", "At least 8 characters")}
                autoComplete="new-password"
                minLength={8}
                required
                className={inputStyle}
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-2 block text-sm font-medium">
                {t("确认密码", "Confirm Password")}
              </label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("再次输入密码", "Enter your password again")}
                autoComplete="new-password"
                required
                className={inputStyle}
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#365B48] py-3 font-medium text-[#F4E8D1] transition-colors hover:bg-[#527D49] disabled:opacity-50"
            >
              {loading ? t("正在创建账户...", "Creating account...") : t("开启我的冒险", "Begin My Adventure")}
            </button>

            <Link
              href="/"
              className="block text-center text-sm text-[#365B48] hover:underline"
            >
              {t("返回首页", "Home")}
            </Link>

          </form>
        )}

      </section>

      <footer className="mt-8 text-sm italic text-[#84A86B]">
        {t("人生，就是你最伟大的冒险。", "Life is your greatest adventure.")}
      </footer>

    </main>
  );
}
