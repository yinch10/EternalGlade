
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

function createRecoveryClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
}

export default function ForgotPasswordPage() {
  const [language, setLanguage] =
    useState<"zh" | "en">("zh");

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [stage, setStage] =
    useState<"email" | "reset" | "done">("email");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const t = (zh: string, en: string) =>
    language === "en" ? en : zh;

  const inputStyle =
    "w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3 text-[#594637] outline-none focus:ring-2 focus:ring-[#84A86B]";

  const buttonStyle =
    "w-full rounded-xl bg-[#365B48] py-4 font-medium text-[#F4E8D1] hover:bg-[#527D49] disabled:opacity-50";

  // Request a recovery email
  async function sendCode(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const supabase = createRecoveryClient();

      const { error: sendError } =
        await supabase.auth.resetPasswordForEmail(
          email.trim()
        );

      if (
        sendError &&
        process.env.NODE_ENV === "development"
      ) {
        const reason =
          sendError.code ??
          String(sendError.status ?? "unknown");

        console.warn("Recovery request failed:", reason);

        setError(t(
          "验证码请求失败：" + reason,
          "Verification request failed: " + reason
        ));

        return;
      }

      setCode("");
      setStage("reset");

    } catch {
      if (process.env.NODE_ENV === "development") {
        setError(t(
          "无法连接验证码服务，请检查网络或 Supabase 配置。",
          "Unable to reach the recovery service."
        ));

        return;
      }

      setStage("reset");

    } finally {
      setLoading(false);
    }
  }

  // Verify recovery code and update password

  async function resetPassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!/^\d{6,10}$/.test(code.trim())) {
      setError(t(
        "请输入邮件中的有效验证码。",
        "Enter the verification code from your email."
      ));
      return;
    }

    if (password.length < 8) {
      setError(t(
        "新密码至少需要8个字符。",
        "Your password must contain at least 8 characters."
      ));
      return;
    }

    if (password !== confirmPassword) {
      setError(t(
        "两次输入的密码不一致。",
        "The passwords do not match."
      ));
      return;
    }

    setLoading(true);

    let verified = false;

    const supabase = createRecoveryClient();

    try {
      const { data, error: verifyError } =
        await supabase.auth.verifyOtp({
          email: email.trim(),
          token: code.trim(),
          type: "recovery",
        });

      if (verifyError || !data.session) {
        setError(t(
          "验证码错误、已过期或请求过于频繁。",
          "The code is invalid, expired, or too many attempts have been made."
        ));
        return;
      }

      verified = true;

      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
        });

      if (updateError) {
        throw updateError;
      }

      // Revoke existing refresh sessions.

      try {
        await supabase.auth.signOut({
          scope: "global",
        });
      } catch {
        // The password has already been updated.
      }

      setPassword("");
      setConfirmPassword("");
      setCode("");
      setStage("done");

    } catch {
      if (verified) {
        try {
          await supabase.auth.signOut({
            scope: "local",
          });
        } catch {
          // Recovery credentials are not persisted.
        }

        setCode("");
        setPassword("");
        setConfirmPassword("");
        setStage("email");

        setError(t(
          "密码未能重置。请检查密码安全要求，并重新申请验证码。",
          "Password reset failed. Check the password requirements and request a new code."
        ));
      } else {
        setError(t(
          "暂时无法完成验证，请稍后重试。",
          "Unable to verify the code. Please try again later."
        ));
      }

    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      lang={language === "en" ? "en" : "zh-CN"}
      className="min-h-screen bg-[#202B40] px-5 py-12"
    >
      <div className="mx-auto w-full max-w-md space-y-8">

        {/* Language selector */}

        <div className="flex justify-end gap-3 text-sm text-[#EAC477]">
          <button
            type="button"
            onClick={() => setLanguage("zh")}
          >
            简体中文
          </button>

          <span>·</span>

          <button
            type="button"
            onClick={() => setLanguage("en")}
          >
            English
          </button>
        </div>

        {/* Header */}

        <header className="space-y-4 text-center">

          <Link
            href="/login"
            className="text-sm text-[#84A86B] hover:underline"
          >
            {t(
              "← 返回登录",
              "← Return to Login"
            )}
          </Link>

          <p className="text-5xl text-[#EAC477]">
            🔐
          </p>

          <h1 className="font-serif text-3xl text-[#EAC477]">
            {t("找回你的账户", "Recover Your Account")}
          </h1>

          <p className="text-sm text-[#C4D49A]">
            {t(
              "你的冒险旅程仍在等待着你。",
              "Your adventure is still waiting for you."
            )}
          </p>

        </header>

        <section className="space-y-5 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {/* Step 1: Request code */}

          {stage === "email" && (
            <form
              onSubmit={sendCode}
              className="space-y-5"
            >
              <h2 className="text-xl font-semibold">
                {t("忘记密码", "Forgot Password")}
              </h2>

              <label htmlFor="email" className="block text-sm">
                {t("注册邮箱", "Registered Email")}
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                required
                disabled={loading}
                className={inputStyle}
              />

              <button
                type="submit"
                disabled={loading}
                className={buttonStyle}
              >
                {loading
                  ? t("正在处理...", "Processing...")
                  : t("发送验证码", "Send Code")}
              </button>
            </form>
          )}

          {/* Step 2: Reset password */}

          {stage === "reset" && (
            <form
              onSubmit={resetPassword}
              className="space-y-5"
            >
              <h2 className="text-xl font-semibold">
                {t("重置密码", "Reset Password")}
              </h2>

              <p className="text-sm leading-relaxed">
                {t(
                  "如果该邮箱符合恢复条件，你将收到验证码。请检查收件箱及垃圾邮件。",
                  "If the email is eligible for recovery, you will receive a code. Check your inbox and spam folder."
                )}
              </p>

              <p className="break-all text-sm">
                {email}
              </p>

              <div>
                <label htmlFor="code" className="mb-2 block">
                  {t("邮件验证码", "Verification Code")}
                </label>

                <input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={10}
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value)
                  }
                  required
                  disabled={loading}
                  className={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block">
                  {t("新密码", "New Password")}
                </label>

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  required
                  disabled={loading}
                  className={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="confirm" className="mb-2 block">
                  {t("确认新密码", "Confirm Password")}
                </label>

                <input
                  id="confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) =>
                    setConfirmPassword(e.target.value)
                  }
                  required
                  disabled={loading}
                  className={inputStyle}
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) =>
                    setShowPassword(e.target.checked)
                  }
                />

                {t("显示密码", "Show Password")}
              </label>

              <button
                type="submit"
                disabled={loading}
                className={buttonStyle}
              >
                {loading
                  ? t("正在重置...", "Resetting...")
                  : t("确认重置密码", "Reset Password")}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setStage("email");
                  setCode("");
                  setPassword("");
                  setConfirmPassword("");
                  setError("");
                }}
                className="w-full text-sm text-[#365B48] hover:underline"
              >
                {t(
                  "更改邮箱或重新申请验证码",
                  "Change email or request another code"
                )}
              </button>

            </form>
          )}

          {/* Step 3: Success */}

          {stage === "done" && (
            <div className="space-y-5 text-center">

              <p className="text-4xl">✦</p>

              <h2 className="text-xl font-semibold text-[#365B48]">
                {t(
                  "密码重置成功",
                  "Password Reset Successful"
                )}
              </h2>

              <p className="text-sm">
                {t(
                  "请使用新密码重新登录。",
                  "Please sign in with your new password."
                )}
              </p>

              <Link
                href="/login"
                className={`${buttonStyle} block`}
              >
                {t("返回登录", "Return to Login")}
              </Link>

            </div>
          )}

        </section>

        <footer className="text-center text-sm italic text-[#84A86B]">
          Life is your greatest adventure.
        </footer>

      </div>
    </main>
  );
}
