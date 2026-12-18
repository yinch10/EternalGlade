
"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { translate } from "@/lib/i18n";
import { usePublicLanguage } from "@/lib/i18n/client";
import LanguageSelect from "@/components/language-select";

export default function LoginPage() {
  const [language, setLanguage] = usePublicLanguage();
  const t = (zh: string, en: string) => translate(language, zh, en);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();

      const { error: authError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (authError) {
        if (authError.code === "email_not_confirmed") {
          setError(t("请先完成邮箱验证，再进入冒险世界。", "Please verify your email before entering the adventure."));
        } else if (authError.status === 429) {
          setError(t("操作次数过多，请稍后再试。", "Too many attempts. Please try again later."));
        } else {
          setError(t("暂时无法登录，请检查邮箱与密码。", "Unable to sign in. Check your email and password."));
        }
        return;
      }

      window.location.replace("/camp");
    } catch {
      setError(t("连接失败，请稍后重试。", "Connection failed. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (loading) return;

    setError("");
    setMessage("");

    if (!email.trim()) {
      setError(t("请先输入你的电子邮箱。", "Enter your email address first."));
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: authError } =
        await supabase.auth.resend({
          type: "signup",
          email: email.trim(),
          options: {
            emailRedirectTo:
              `${window.location.origin}/auth/callback`,
          },
        });

      if (authError) {
        if (
          authError.code === "over_email_send_rate_limit" ||
          authError.status === 429
        ) {
          setError(t("邮件发送次数已达上限，请稍后再试。", "The email sending limit has been reached. Try again later."));
        } else {
          setError(t("暂时无法发送验证邮件。", "Unable to send a verification email right now."));
        }
        return;
      }

      setMessage(
        t("如果账户尚未验证，请检查收件箱及垃圾邮件文件夹。", "If your account is not verified yet, check your inbox and spam folder.")
      );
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
        {t("欢迎回来，旅者。", "Welcome Back, Wayfarer.")}
      </h1>

      <p className="mt-2 text-[#F4E8D1]">
        {language === "zh" ? "Welcome back, Wayfarer." : "欢迎回来，旅者。"}
      </p>

      <section className="mt-8 w-full max-w-md rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-8 text-[#594637] shadow-xl">

        <form onSubmit={handleLogin} className="space-y-5">

          <h2 className="text-center font-serif text-2xl font-semibold">
            {t("登录旅者账户", "Sign In")}
          </h2>

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium">
              {t("电子邮箱", "Email")}
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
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
              autoComplete="current-password"
              placeholder={t("输入你的密码", "Enter your password")}
              required
              className={inputStyle}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {message && (
            <p role="status" className="rounded-lg bg-green-100 p-3 text-sm text-green-800">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#365B48] py-3 font-medium text-[#F4E8D1] transition-colors hover:bg-[#527D49] disabled:opacity-50"
          >
            {loading ? t("处理中...", "Signing in...") : t("继续我的冒险", "Continue My Adventure")}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={loading}
            className="block w-full text-center text-sm text-[#365B48] hover:underline disabled:opacity-50"
          >
            {t("重新发送验证邮件", "Resend Verification Email")}
          </button>
<Link
  href="/forgot-password"
  className="mt-4 block text-center text-sm font-medium text-[#365B48] hover:underline"
>
  忘记密码？ / Forgot Password?
</Link>
          <p className="text-center text-sm">
            {t("还没有账户？", "New here?")}{" "}
            <Link href="/register" className="font-medium text-[#365B48] hover:underline">
              {t("开启新的冒险", "Start a New Adventure")}
            </Link>
          </p>

          <Link
            href="/"
            className="block text-center text-sm text-[#365B48] hover:underline"
          >
            {t("返回首页", "Home")}
          </Link>

        </form>

      </section>

      <footer className="mt-8 text-sm italic text-[#84A86B]">
        {t("人生，就是你最伟大的冒险。", "Life is your greatest adventure.")}
      </footer>

    </main>
  );
}
