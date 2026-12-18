
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ChangePasswordForm from "@/components/change-password-form";

async function PasswordContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (
    authError ||
    !user ||
    !user.email_confirmed_at
  ) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("preferred_language")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return (
      <p className="text-center text-[#F4E8D1]">
        Unable to load account settings.
      </p>
    );
  }

  if (!profile) redirect("/camp");

  const language =
    profile.preferred_language === "en"
      ? "en"
      : "zh";

  const t = (zh: string, en: string) =>
    language === "en" ? en : zh;

  return (
    <div
      lang={language === "en" ? "en" : "zh-CN"}
      className="mx-auto w-full max-w-xl space-y-8"
    >

      <header className="space-y-4 text-center">

        <Link
          href="/settings"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t(
            "← 返回旅人设置",
            "← Return to Settings"
          )}
        </Link>

        <p className="text-5xl text-[#EAC477]">
          🔐
        </p>

        <h1 className="font-serif text-4xl text-[#EAC477]">
          {t("账户安全", "Account Security")}
        </h1>

        <p className="text-sm text-[#C4D49A]">
          {t(
            "守护属于你的私人冒险空间。",
            "Protect your personal adventure."
          )}
        </p>

      </header>

      <ChangePasswordForm language={language} />

      <footer className="text-center text-sm italic text-[#84A86B]">
        EternalGlade
      </footer>

    </div>
  );
}

export default function PasswordPage() {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            Loading...
          </p>
        }
      >
        <PasswordContent />
      </Suspense>

    </main>
  );
}
