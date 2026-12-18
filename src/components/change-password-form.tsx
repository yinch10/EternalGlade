
"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  language: "zh" | "en";
};

export default function ChangePasswordForm({
  language,
}: Props) {
  const [currentPassword, setCurrentPassword] =
    useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const t = (zh: string, en: string) =>
    language === "en" ? en : zh;

  const inputStyle =
    "w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3 text-[#594637] outline-none focus:ring-2 focus:ring-[#84A86B]";

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setSuccess(false);

    if (!currentPassword) {
      setError(t(
        "请输入当前密码。",
        "Please enter your current password."
      ));
      return;
    }

    if (newPassword.length < 8) {
      setError(t(
        "新密码至少需要8个字符。",
        "Your new password must contain at least 8 characters."
      ));
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t(
        "两次输入的新密码不一致。",
        "The new passwords do not match."
      ));
      return;
    }

    if (currentPassword === newPassword) {
      setError(t(
        "新密码不能与当前密码相同。",
        "Your new password must differ from your current password."
      ));
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user ||
        !user.email_confirmed_at) {
        window.location.replace("/login");
        return;
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          current_password: currentPassword,
          password: newPassword,
        });

      if (updateError) {
        if (
          updateError.code ===
          "reauthentication_needed"
        ) {
          setError(t(
            "请重新登录后再尝试修改密码。",
            "Please sign in again before changing your password."
          ));
        } else {
          setError(t(
            "修改失败。请检查当前密码与新密码是否符合安全要求，或稍后重试。",
            "Unable to change password. Check your current password and password requirements, or try again later."
          ));
        }

        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(true);

    } catch {
      setError(t(
        "连接失败，请稍后重试。",
        "Connection failed. Please try again later."
      ));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]"
    >

      <h2 className="font-serif text-xl font-semibold">
        {t("修改账户密码", "Change Account Password")}
      </h2>

      <div>
        <label
          htmlFor="current-password"
          className="mb-2 block font-medium"
        >
          {t("当前密码", "Current Password")}
        </label>

        <input
          id="current-password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) =>
            setCurrentPassword(e.target.value)
          }
          required
          disabled={loading}
          className={inputStyle}
        />
      </div>

      <div>
        <label
          htmlFor="new-password"
          className="mb-2 block font-medium"
        >
          {t("新密码", "New Password")}
        </label>

        <input
          id="new-password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) =>
            setNewPassword(e.target.value)
          }
          minLength={8}
          required
          disabled={loading}
          className={inputStyle}
        />

        <p className="mt-2 text-xs">
          {t(
            "至少8个字符，并符合账户安全要求。",
            "At least 8 characters and must meet account security requirements."
          )}
        </p>
      </div>

      <div>
        <label
          htmlFor="confirm-password"
          className="mb-2 block font-medium"
        >
          {t("确认新密码", "Confirm New Password")}
        </label>

        <input
          id="confirm-password"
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
          className="accent-[#365B48]"
        />

        {t("显示密码", "Show Password")}
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="rounded-lg bg-[#365B48] p-4 text-sm text-[#F4E8D1]"
        >
          {t(
            "密码修改成功！",
            "Your password has been updated successfully!"
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-[#365B48] py-4 font-medium text-[#F4E8D1] hover:bg-[#527D49] disabled:opacity-50"
      >
        {loading
          ? t("正在修改...", "Updating...")
          : t("确认修改密码", "Change Password")}
      </button>

    </form>
  );
}
