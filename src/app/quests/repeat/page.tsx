
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getLanguage, getLocale, translate } from "@/lib/i18n";

type Props = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

async function manageRepeat(formData: FormData) {
  "use server";

  const id = String(formData.get("id") ?? "");
  const action = String(formData.get("action") ?? "");
  const frequency = String(
    formData.get("frequency") ?? ""
  );

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    || !["create", "pause", "resume", "stop"].includes(action)
  ) {
    redirect("/quests/repeat?error=1");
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
    "manage_quest_repeat",
    {
      p_id: id,
      p_action: action,
      p_frequency: frequency || null,
    }
  );

  if (error) {
    console.warn("Manage repeat:", error);
    redirect("/quests/repeat?error=1");
  }

  revalidatePath("/quests");
  revalidatePath("/quests/repeat");

  redirect("/quests/repeat?success=1");
}

async function RepeatContent({ searchParams }: Props) {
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
      .select("id, preferred_language")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    return <p className="text-[#F4E8D1]">无法读取玩家资料。 Unable to load player profile.</p>;
  }

  if (!profile) {
    redirect("/camp");
  }

  const language = getLanguage(profile.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);
  const dateFormatter = new Intl.DateTimeFormat(getLocale(language), {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const { error: syncError } = await supabase.rpc(
    "sync_recurring_quests"
  );

  if (syncError) {
    console.warn("Repeat sync:", syncError);
    return <p className="text-[#F4E8D1]">{t("暂时无法同步重复计划。", "Unable to sync recurring plans.")}</p>;
  }

  const [plansResult, questsResult] = await Promise.all([
    supabase
      .from("recurring_quests")
      .select("*")
      .eq("player_id", user.id)
      .order("created_at", { ascending: false }),

    supabase
      .from("player_quests")
      .select("id, title_zh, quest_type, raw_xp")
      .eq("player_id", user.id)
      .eq("status", "active")
      .is("template_id", null)
      .is("recurrence_id", null)
      .order("accepted_at", { ascending: false }),
  ]);

  if (plansResult.error || questsResult.error) {
    console.warn(
      "Repeat lookup:",
      plansResult.error,
      questsResult.error
    );

    return <p className="text-[#F4E8D1]">{t("暂时无法读取重复任务。", "Unable to load recurring quests.")}</p>;
  }

  const plans = plansResult.data ?? [];
  const quests = questsResult.data ?? [];

  const panelStyle =
    "space-y-5 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]";

  const buttonStyle =
    "rounded-lg bg-[#365B48] px-4 py-3 text-sm text-[#F4E8D1] hover:bg-[#527D49]";

  const stateNames: Record<string, string> = {
    active: t("重复中", "Repeating"),
    paused: t("已暂停", "Paused"),
    stopped: t("已停止", "Stopped"),
  };

  return (
    <div lang={getLocale(language)} className="mx-auto w-full max-w-3xl space-y-8">

      <header className="space-y-4 text-center">

        <Link
          href="/quests"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t("← 返回星辉委托板", "← Back to Quest Board")}
        </Link>

        <p className="text-5xl text-[#EAC477]">✦</p>

        <h1 className="font-serif text-3xl text-[#EAC477]">
          {t("不息的旅程", "An Unfolding Journey")}
        </h1>

        <p className="text-[#F4E8D1]">
          {language === "zh" ? "Recurring Quests" : "重复任务"}
        </p>

        <p className="text-sm text-[#C4D49A]">
          {t("让微小的行动，成为生活的一部分。", "Make small actions part of your everyday life.")}
        </p>

      </header>

      {params.error && (
        <p role="alert" className="rounded-lg bg-red-100 p-4 text-red-700">
          {t("暂时无法更新重复计划，请检查任务状态。", "Unable to update this recurring plan. Check its status and try again.")}
        </p>
      )}

      {params.success && (
        <p role="status" className="rounded-lg bg-[#365B48] p-4 text-[#F4E8D1]">
          {t("重复计划已更新。", "Recurring plan updated.")}
        </p>
      )}

      <section className={panelStyle}>

        <h2 className="font-serif text-xl font-semibold">
          {t("创建重复计划", "Create a Recurring Plan")}
        </h2>

        <p className="text-sm">
          {t("从尚未完成的自定义任务中选择。", "Choose from your unfinished custom quests.")}
        </p>

        {quests.length === 0 && (
          <p className="text-sm">{t("暂无可以设置重复的任务。", "No quests are available to repeat.")}</p>
        )}

        {quests.map((quest) => (
          <article
            key={quest.id}
            className="rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4"
          >

            <h3 className="font-medium">
              {quest.title_zh}
            </h3>

            <p className="mt-2 text-sm">
              {t("基础奖励：", "Base reward: ")}{quest.raw_xp} XP
            </p>

            <form action={manageRepeat} className="mt-4">

              <input type="hidden" name="id" value={quest.id} />

              <input type="hidden" name="action" value="create" />

              <input
                type="hidden"
                name="frequency"
                value={
                  quest.quest_type === "daily"
                    ? "daily"
                    : "weekly"
                }
              />

              <button type="submit" className={buttonStyle}>
                {quest.quest_type === "daily"
                  ? t("设为每天重复", "Repeat Daily")
                  : t("设为每周重复", "Repeat Weekly")}
              </button>

            </form>

          </article>
        ))}

        <Link
          href="/quests/create"
          className="block text-sm text-[#365B48] hover:underline"
        >
          {t("＋ 创建新的自定义任务", "＋ Create a Custom Quest")}
        </Link>

      </section>

      <section className={panelStyle}>

        <h2 className="font-serif text-xl font-semibold">
          {t("我的重复计划", "My Recurring Plans")}
        </h2>

        {plans.length === 0 && (
          <p className="text-sm">{t("你还没有建立重复计划。", "You have not created any recurring plans yet.")}</p>
        )}

        {plans.map((plan) => (
          <article
            key={plan.id}
            className="space-y-3 rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4"
          >

            <div className="flex flex-wrap justify-between gap-2">

              <h3 className="font-semibold">
                {plan.title}
              </h3>

              <span className="text-sm text-[#365B48]">
                {stateNames[plan.state]}
              </span>

            </div>

            <p className="text-sm">
              {plan.frequency === "daily"
                ? t("每天重复", "Repeats daily")
                : t("每周一重复", "Repeats weekly on Monday")}
            </p>

            <p className="text-xs">
              {t("最近生成周期：", "Latest period: ")}{dateFormatter.format(new Date(`${plan.last_period_start}T12:00:00Z`))}
            </p>

            {plan.state !== "stopped" && (
              <div className="flex flex-wrap gap-3">

                <form action={manageRepeat}>

                  <input type="hidden" name="id" value={plan.id} />

                  <input
                    type="hidden"
                    name="action"
                    value={
                      plan.state === "active"
                        ? "pause"
                        : "resume"
                    }
                  />

                  <button type="submit" className={buttonStyle}>
                    {plan.state === "active"
                      ? t("暂停重复", "Pause")
                      : t("恢复重复", "Resume")}
                  </button>

                </form>

                <form action={manageRepeat}>

                  <input type="hidden" name="id" value={plan.id} />

                  <input type="hidden" name="action" value="stop" />

                  <button
                    type="submit"
                    className="rounded-lg border border-[#D6C4A6] px-4 py-3 text-sm"
                  >
                    {t("停止重复", "Stop Repeating")}
                  </button>

                </form>

              </div>
            )}

          </article>
        ))}

        <p className="text-xs leading-relaxed">
          {t("暂停或停止重复不会删除当前任务及历史成长记录。当前任务仍可在截止时间前完成。", "Pausing or stopping a plan does not delete current quests or growth history. Current quests can still be completed before their deadline.")}
        </p>

      </section>

    </div>
  );
}

export default function RepeatPage({ searchParams }: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            正在整理重复计划... Loading recurring plans...
          </p>
        }
      >
        <RepeatContent searchParams={searchParams} />
      </Suspense>

    </main>
  );
}
