
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

async function manageDeletion(formData: FormData) {
  "use server";

  const action = formData.get("action");
  const password = formData.get("password");

  if (
    (action !== "request" && action !== "cancel") ||
    typeof password !== "string" ||
    !password
  ) {
    redirect("/settings/delete-account?error=invalid");
  }

  if (
    action === "request" &&
    formData.get("confirm") !== "yes"
  ) {
    redirect("/settings/delete-account?error=confirm");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (
    authError ||
    !user ||
    !user.email ||
    !user.email_confirmed_at
  ) {
    redirect("/login");
  }

  const { data, error: verifyError } =
    await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });

  if (
    verifyError ||
    !data.session ||
    data.user?.id !== user.id
  ) {
    redirect("/settings/delete-account?error=password");
  }

  const { error } = await supabase.rpc(
    "manage_account_deletion",
    { p_action: action }
  );

  if (error) {
    console.warn("Account deletion:", error.code);
    redirect("/settings/delete-account?error=save");
  }

  revalidatePath("/settings/delete-account");

  redirect(
    `/settings/delete-account?success=${action}`
  );
}

async function DeletionContent({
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
      .select("preferred_language, reward_timezone")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    return (
      <p className="text-center text-[#F4E8D1]">
        无法读取账户 / Unable to load account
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

  const { data: pending, error } =
    await supabase
      .from("account_deletion_requests")
      .select("requested_at, delete_after")
      .eq("player_id", user.id)
      .maybeSingle();

  if (error) {
    return (
      <p className="text-center text-[#F4E8D1]">
        {t(
          "无法读取注销状态。",
          "Unable to load deletion status."
        )}
      </p>
    );
  }

  const deletionDate = pending
    ? new Intl.DateTimeFormat(
        language === "en" ? "en-US" : "zh-CN",
        {
          timeZone: profile.reward_timezone,
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }
      ).format(new Date(pending.delete_after))
    : "";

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
          {t("← 返回旅人设置", "← Return to Settings")}
        </Link>

        <p className="text-5xl text-[#EAC477]">✦</p>

        <h1 className="font-serif text-3xl text-[#EAC477]">
          {t("账户注销", "Account Deletion")}
        </h1>

        <p className="text-sm text-[#C4D49A]">
          {t(
            "你的旅程始终由你自己决定。",
            "Your journey is always yours to decide."
          )}
        </p>

      </header>

      {params.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-100 p-4 text-sm text-red-700"
        >
          {params.error === "password"
            ? t(
                "密码验证失败。",
                "Password verification failed."
              )
            : t(
                "操作失败，请重试。",
                "Operation failed. Please try again."
              )}
        </p>
      )}

      {((params.success === "cancel" && !pending) ||
        (params.success === "request" && pending)) && (
        <p
          role="status"
          className="rounded-lg bg-[#365B48] p-4 text-[#F4E8D1]"
        >
          {pending
            ? t(
                "注销申请已保存。",
                "Deletion request saved."
              )
            : t(
                "注销申请已撤回。",
                "Deletion request canceled."
              )}
        </p>
      )}

      <section className="space-y-6 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

        {pending ? (
          <>
            <h2 className="text-xl font-semibold">
              {t("等待注销", "Pending Deletion")}
            </h2>

            <div className="rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4">

              <p className="text-sm">
                {t(
                  "冷静期结束时间",
                  "Grace Period Ends"
                )}
              </p>

              <p className="mt-3 text-xl font-medium">
                {deletionDate}
              </p>

            </div>

            <p className="text-sm leading-relaxed">
              {t(
                "你的成长记录仍然保留。你可以撤回注销申请。",
                "Your growth records are still intact. You may cancel your deletion request."
              )}
            </p>
          </>
        ) : (
          <>
            <h2 className="text-xl font-semibold">
              {t(
                "申请注销账户",
                "Request Account Deletion"
              )}
            </h2>

            <p className="text-sm leading-relaxed">
              {t(
                "注销账户设有30天冷静期。永久删除后，以下资料将无法通过网站恢复：",
                "Account deletion includes a 30-day grace period. After permanent deletion, the following data cannot be restored through the website:"
              )}
            </p>

            <ul className="list-disc space-y-2 pl-5 text-sm">
              <li>
                {t(
                  "角色、等级与属性",
                  "Character, levels and attributes"
                )}
              </li>
              <li>
                {t("任务与专注记录", "Quests and focus records")}
              </li>
              <li>
                {t("冒险日志与称号", "Adventure journal and titles")}
              </li>
              <li>
                {t("账户与个人资料", "Account and personal data")}
              </li>
            </ul>

            <Link
              href="/settings"
              className="block rounded-lg border border-[#365B48] p-3 text-center text-sm text-[#365B48]"
            >
              {t(
                "先导出我的资料",
                "Export My Data First"
              )}
            </Link>
          </>
        )}

        <hr className="border-[#D6C4A6]" />

        <form action={manageDeletion} className="space-y-5">

          <input
            type="hidden"
            name="action"
            value={pending ? "cancel" : "request"}
          />

          <div>

            <label
              htmlFor="password"
              className="mb-2 block text-sm"
            >
              {t("验证当前密码", "Verify Current Password")}
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3"
            />

          </div>

          {!pending && (
            <label className="flex items-start gap-3 text-sm leading-relaxed">

              <input
                type="checkbox"
                name="confirm"
                value="yes"
                required
                className="mt-1 accent-[#365B48]"
              />

              <span>
                {t(
                  "我了解永久删除的后果，并确认提交注销申请。",
                  "I understand the consequences of permanent deletion and confirm my request."
                )}
              </span>

            </label>
          )}

          <button
            type="submit"
            className={`w-full rounded-xl py-4 font-medium ${
              pending
                ? "bg-[#365B48] text-[#F4E8D1]"
                : "border border-[#A45E38] text-[#A45E38] hover:bg-[#A45E38]/10"
            }`}
          >
            {pending
              ? t("撤回注销申请", "Cancel Deletion Request")
              : t("确认申请注销", "Confirm Deletion Request")}
          </button>

        </form>

        <p className="text-center text-xs text-[#79664D]">
          {t(
            "开发测试阶段：自动永久删除尚未启用。",
            "Development mode: permanent deletion is not enabled."
          )}
        </p>

      </section>

      <footer className="text-center text-sm italic text-[#84A86B]">
        Life is your greatest adventure.
      </footer>

    </div>
  );
}

export default function DeleteAccountPage({
  searchParams,
}: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">
      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            Loading...
          </p>
        }
      >
        <DeletionContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
