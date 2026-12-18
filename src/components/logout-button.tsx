
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { translate, type Language } from "@/lib/i18n";

export default function LogoutButton({ language }: { language: Language }) {
  const t = (zh: string, en: string) => translate(language, zh, en);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { error: authError } =
        await supabase.auth.signOut({
          scope: "local",
        });

      if (authError) {
        setError(t("登出请求未完整完成，请刷新页面检查登录状态。", "Sign-out did not finish. Refresh to check your session."));
        return;
      }

      window.location.replace("/login");
    } catch {
      setError(t("连接失败，请稍后重试。", "Connection failed. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        onClick={handleLogout}
        disabled={loading}
        className="rounded-xl border border-[#EAC477] bg-[#365B48] px-6 py-3 text-[#F4E8D1] transition-colors hover:bg-[#527D49] disabled:opacity-50"
      >
        {loading ? t("正在登出...", "Signing out...") : t("暂别森林", "Leave the Forest")}
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
