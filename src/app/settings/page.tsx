
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  getLanguage,
  translate,
  getLocale,
  LANGUAGE_COOKIE,
} from "@/lib/i18n";

type Props = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

const inputStyle =
  "w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3 text-[#594637] outline-none focus:ring-2 focus:ring-[#84A86B]";

const panelStyle =
  "space-y-5 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]";

async function saveSettings(formData: FormData) {
  "use server";

  const nickname = String(
    formData.get("nickname") ?? ""
  ).trim();

  const language = String(
    formData.get("language") ?? ""
  );

  if (
    !nickname ||
    nickname.length > 30 ||
    !["zh", "en"].includes(language)
  ) {
    redirect("/settings?error=invalid");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "update_player_settings",
    {
      p_nickname: nickname,
      p_language: language,
    }
  );

  if (error) {
    console.warn("Update settings:", error);
    redirect("/settings?error=save");
  }

  (await cookies()).set(LANGUAGE_COOKIE, language, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  revalidatePath("/settings");
  revalidatePath("/camp");
  revalidatePath("/quests");
  revalidatePath("/honors");
  revalidatePath("/journal");
  revalidatePath("/stats");

  redirect("/settings?success=1");
}

async function SettingsContent({
  searchParams,
}: Props) {
  await connection();

  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select(
        "id, nickname, preferred_language, reward_timezone, created_at"
      )
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.warn("Settings profile:", profileError);

    return (
      <p className="text-center text-[#F4E8D1]">
        暂时无法读取设置。 Unable to load settings.
      </p>
    );
  }

  if (!profile) redirect("/camp");

  // Language preference

  const language = getLanguage(
    profile.preferred_language
  );

  const t = (zh: string, en: string) =>
    translate(language, zh, en);

  const birthDate = new Intl.DateTimeFormat(
    getLocale(language),
    {
      timeZone: profile.reward_timezone,
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  ).format(new Date(profile.created_at));

  return (
    <div
      lang={getLocale(language)}
      className="mx-auto w-full max-w-xl space-y-8"
    >

      <header className="space-y-4 text-center">

        <Link
          href="/camp"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t(
            "← 返回森林营地",
            "← Return to Camp"
          )}
        </Link>

        <p className="text-5xl text-[#EAC477]">
          ⚙
        </p>

        <h1 className="font-serif text-4xl text-[#EAC477]">
          {t("旅人设置", "Wayfarer Settings")}
        </h1>

        <p className="text-sm text-[#C4D49A]">
          {t(
            "按照自己的方式，开启属于你的旅程。",
            "Begin your journey in your own way."
          )}
        </p>

      </header>

      {params.success === "1" && (
        <p
          role="status"
          className="rounded-lg bg-[#365B48] p-4 text-[#F4E8D1]"
        >
          {t(
            "个人设置已保存。",
            "Your settings have been saved."
          )}
        </p>
      )}

      {params.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-100 p-4 text-red-700"
        >
          {t(
            "暂时无法保存设置，请检查输入资料。",
            "Unable to save settings. Please check your input."
          )}
        </p>
      )}

      <form
        action={saveSettings}
        className={panelStyle}
      >

        <h2 className="font-serif text-2xl font-semibold">
          {t("个人资料", "Personal Profile")}
        </h2>

        <div>

          <label
            htmlFor="nickname"
            className="mb-2 block font-medium"
          >
            {t("玩家昵称", "Nickname")}
          </label>

          <input
            id="nickname"
            name="nickname"
            defaultValue={profile.nickname}
            required
            maxLength={30}
            className={inputStyle}
          />

          <p className="mt-2 text-xs">
            {t(
              "昵称可以重复，也可以随时修改。最多30个字符。",
              "Nicknames do not need to be unique and can be changed anytime. Maximum 30 characters."
            )}
          </p>

        </div>

        <hr className="border-[#D6C4A6]" />

        <h2 className="font-serif text-xl font-semibold">
          {t("语言与地区", "Language and Region")}
        </h2>

        <div>

          <label
            htmlFor="language"
            className="mb-2 block font-medium"
          >
            {t("偏好语言", "Preferred Language")}
          </label>

          <select
            id="language"
            name="language"
            defaultValue={language}
            className={inputStyle}
          >
            <option value="zh">
              简体中文
            </option>

            <option value="en">
              English
            </option>
          </select>

          <p className="mt-2 text-xs">
            {t(
              "保存后，已支持多语言的页面将使用所选语言。",
              "After saving, localized pages will use your selected language."
            )}
          </p>

        </div>

        <div>

          <p className="mb-2 font-medium">
            {t("账户时区", "Account Time Zone")}
          </p>

          <p className="break-all rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] p-3 text-sm">
            {profile.reward_timezone}
          </p>

          <p className="mt-2 text-xs leading-relaxed">
            {t(
              "每日任务、经验软上限与重复周期均使用账户时区。目前暂不支持修改。",
              "Daily quests, XP limits and recurring quests follow your account time zone. Time zone changes are currently unavailable."
            )}
          </p>

        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-[#365B48] py-4 font-medium text-[#F4E8D1] hover:bg-[#527D49]"
        >
          {t("保存设置", "Save Settings")}
        </button>

      </form>

      <section className={panelStyle}>

        <h2 className="font-serif text-xl font-semibold">
          {t("账户资料", "Account Information")}
        </h2>

        <div>

          <p className="text-xs text-[#79664D]">
            {t("注册邮箱", "Registered Email")}
          </p>

          <p className="mt-2 break-all text-sm">
            {user.email ?? t("未提供", "Not provided")}
          </p>

          <p className="mt-2 text-xs text-[#365B48]">
            {t("✓ 邮箱已验证", "✓ Email Verified")}
          </p>

        </div>

        <hr className="border-[#D6C4A6]" />

        <div>

          <p className="text-xs text-[#79664D]">
            {t("永久玩家 ID", "Permanent Player ID")}
          </p>

          <p className="mt-2 break-all rounded-lg bg-[#FFF8E9] p-3 font-mono text-xs">
            {profile.id}
          </p>

          <p className="mt-2 text-xs">
            {t(
              "玩家 ID 不会随昵称修改而改变。",
              "Your player ID remains the same when you change your nickname."
            )}
          </p>

        </div>

        <hr className="border-[#D6C4A6]" />

        <div>

          <p className="text-xs text-[#79664D]">
            {t(
              "冒险旅程开始于",
              "Your Adventure Began On"
            )}
          </p>

          <p className="mt-2 font-medium">
            {birthDate}
          </p>

        </div>

      </section>
<section className="rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

  <h2 className="font-serif text-xl font-semibold">
    🔐 {t("账户安全", "Account Security")}
  </h2>

  <Link
    href="/settings/password"
    prefetch={false}
    className="mt-5 block rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] p-4 hover:bg-white"
  >
    {t("修改密码", "Change Password")} →
  </Link>

</section>

<section className="space-y-5 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

  <h2 className="font-serif text-xl font-semibold">
    {t("我的数据", "My Data")}
  </h2>

  <p className="text-sm leading-relaxed">
    {t(
      "你的成长记录属于你自己。你可以随时下载并保存这些资料。",
      "Your growth records belong to you. Download and keep your data anytime."
    )}
  </p>

  {[
    {
      kind: "quests",
      name: t("任务记录", "Quest Records"),
    },
    {
      kind: "journal",
      name: t("冒险日志", "Adventure Journal"),
    },
    {
      kind: "titles",
      name: t("荣誉与称号", "Honors and Titles"),
    },
    {
      kind: "revocations",
      name: t("撤销历史", "Revocation History"),
    },
  ].map((item) => (
    <a
      key={item.kind}
      href={`/api/export/${item.kind}`}
      download
      className="flex items-center justify-between gap-3 rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] p-4 text-sm hover:bg-white"
    >
      <span>{item.name}</span>

      <span className="font-medium text-[#365B48]">
        ↓ CSV
      </span>
    </a>
  ))}

  <p className="text-xs text-[#79664D]">
    {t(
      "导出的文件可以使用 Excel、Numbers 或其他电子表格软件打开。",
      "Exported files can be opened in Excel, Numbers, or other spreadsheet applications."
    )}
  </p>

</section>
<section className="space-y-4 rounded-2xl border border-[#A45E38]/60 bg-[#F4E8D1] p-6 text-[#594637]">

  <h2 className="font-serif text-xl font-semibold">
    {t("账户管理", "Account Management")}
  </h2>

  <Link
    href="/settings/delete-account"
    prefetch={false}
    className="block rounded-lg border border-[#A45E38]/50 p-4 text-sm text-[#A45E38] hover:bg-[#A45E38]/10"
  >
    {t("申请或撤回账户注销", "Manage Account Deletion")} →
  </Link>

</section>
      <footer className="text-center text-sm italic text-[#84A86B]">
        {t(
          "人生，就是你最伟大的冒险。",
          "Life is your greatest adventure."
        )}
      </footer>

    </div>
  );
}

export default function SettingsPage({
  searchParams,
}: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            正在载入... Loading...
          </p>
        }
      >
        <SettingsContent
          searchParams={searchParams}
        />
      </Suspense>

    </main>
  );
}
