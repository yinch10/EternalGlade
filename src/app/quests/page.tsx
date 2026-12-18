
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import DailyQuests from "@/components/daily-quests";
import { getLanguage, getLocale, translate, ATTRIBUTE_NAMES, DIFFICULTY_NAMES } from "@/lib/i18n";

const attributes: Record<
  string,
  { icon: string; color: string }
> = {
  str: {
    icon: "⚔️",
    color: "#C17A55",
  },
  int: {
    icon: "📖",
    color: "#5489C7",
  },
  cha: {
    icon: "💜",
    color: "#9380B5",
  },
  cre: {
    icon: "✨",
    color: "#AD8536",
  },
  vit: {
    icon: "🌿",
    color: "#689D78",
  },
};

type Props = {
  searchParams: Promise<{
    error?: string;
    accepted?: string;
    completed?: string;
    updated?: string;
    q?: string;
    attribute?: string;
    difficulty?: string;
    historyPage?: string;
  }>;
};

type Quest = {
  id: string;
  template_id?: string | null;
  title_zh: string;
  title_en?: string | null;
  description_zh: string;
  description_en?: string | null;
  difficulty: string;
  primary_attribute: string;
  secondary_attribute: string | null;
  raw_xp: number;
  quest_type?: string;
};

const cardStyle =
  "rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4";

const panelStyle =
  "rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]";

const buttonStyle =
  "w-full rounded-lg bg-[#365B48] py-3 text-sm font-medium text-[#F4E8D1] hover:bg-[#527D49] disabled:cursor-not-allowed disabled:opacity-50";

// Accept a system quest

async function acceptQuest(formData: FormData) {
  "use server";

  const templateId = formData.get("templateId");

  if (
    typeof templateId !== "string" ||
    !templateId ||
    templateId.length > 100
  ) {
    redirect("/quests?error=accept");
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
    "accept_quest",
    { p_template_id: templateId }
  );

  if (error) {
    console.warn("Accept quest:", error);
    redirect("/quests?error=accept");
  }

  revalidatePath("/quests");
  redirect("/quests?accepted=1");
}

// Reusable quest information

function QuestDetails({ quest, language }: { quest: Quest; language: "zh" | "en" }) {
  const attr = attributes[quest.primary_attribute];
  const t = (zh: string, en: string) => translate(language, zh, en);
  const systemQuest = quest.template_id === undefined || quest.template_id !== null;
  const title = systemQuest
    ? (language === "en" ? quest.title_en || quest.title_zh : quest.title_zh)
    : quest.title_zh;
  const description = systemQuest
    ? (language === "en" ? quest.description_en || quest.description_zh : quest.description_zh)
    : quest.description_zh;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">
          {attr?.icon} {title}
        </h3>

        <span className="shrink-0 text-sm text-[#79664D]">
          {t(`基础 ${quest.raw_xp} XP`, `Base ${quest.raw_xp} XP`)}
        </span>
      </div>

      <p className="mt-3 text-sm">
        {description}
      </p>

      <p
        className="mt-3 text-xs font-medium"
        style={{ color: attr?.color }}
      >
        {ATTRIBUTE_NAMES[quest.primary_attribute]?.[language]} · {DIFFICULTY_NAMES[quest.difficulty]?.[language]}
      </p>

      {quest.quest_type && (
        <p className="mt-2 text-xs font-medium text-[#79664D]">
          {quest.quest_type === "daily"
            ? t("☀ 每日任务 · 当天午夜结束", "☀ Daily · Ends at midnight")
            : quest.quest_type === "long_term"
              ? t("✦ 长期任务", "✦ Long-term")
              : t("普通任务", "Regular")}
        </p>
      )}

      {quest.secondary_attribute && (
        <p className="mt-1 text-xs">
          {t("次要属性：", "Secondary attribute: ")}
          {ATTRIBUTE_NAMES[quest.secondary_attribute]?.[language]}
        </p>
      )}
    </>
  );
}

// Main quest board

async function QuestContent({ searchParams }: Props) {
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

  // Read player profile

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("id, xp, preferred_language")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.warn("Profile lookup:", profileError);

    return (
      <p className="text-center text-[#F4E8D1]">
        暂时无法读取玩家资料，请刷新页面。 Unable to load player profile. Refresh the page.
      </p>
    );
  }

  if (!profile) {
    redirect("/camp");
  }

  const language = getLanguage(profile.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);
  const rewardDateFormatter = new Intl.DateTimeFormat(getLocale(language), {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  // Synchronize daily and recurring quests

  const { error: syncError } = await supabase.rpc(
    "sync_recurring_quests"
  );

  if (syncError) {
    console.warn("Quest sync:", syncError);

    return (
      <p className="text-center text-[#F4E8D1]">
        {t("暂时无法更新任务状态，请刷新页面。", "Unable to update quest status. Refresh the page.")}
      </p>
    );
  }

  // Completed quest pagination

  const historyPage =
    typeof params.historyPage === "string" &&
    /^\d{1,6}$/.test(params.historyPage)
      ? Math.max(1, Number(params.historyPage))
      : 1;

  const historyStart = (historyPage - 1) * 20;

  // Read quests

  const [templateResult, activeResult, completedResult] =
    await Promise.all([
      supabase
        .from("quest_templates")
        .select("*")
        .eq("is_active", true)
        .order("id"),

      supabase
        .from("player_quests")
        .select("*")
        .eq("player_id", user.id)
        .eq("status", "active")
        .order("accepted_at", { ascending: false }),

      supabase
        .from("player_quests")
        .select("*", { count: "exact" })
        .eq("player_id", user.id)
        .eq("status", "completed")
        .order("completed_at", { ascending: false })
        .order("id", { ascending: false })
        .range(historyStart, historyStart + 19),
    ]);

  if (
    templateResult.error ||
    activeResult.error ||
    completedResult.error
  ) {
    console.warn("Templates:", templateResult.error);
    console.warn("Active quests:", activeResult.error);
    console.warn("Completed quests:", completedResult.error);

    return (
      <p className="text-center text-[#F4E8D1]">
        {t("暂时无法读取任务，请刷新页面后重试。", "Unable to load quests. Refresh and try again.")}
      </p>
    );
  }

  const templates = templateResult.data ?? [];
  const activeQuests = activeResult.data ?? [];
  const completedQuests = completedResult.data ?? [];

  const acceptedIds = new Set(
    activeQuests.map((quest) => quest.template_id)
  );

  // Quest library search and filters

  const keyword =
    typeof params.q === "string"
      ? params.q.trim().toLowerCase()
      : "";

  const selectedAttribute =
    typeof params.attribute === "string" &&
    ["str", "int", "cha", "cre", "vit"].includes(
      params.attribute
    )
      ? params.attribute
      : "all";

  const selectedDifficulty =
    typeof params.difficulty === "string" &&
    ["easy", "growth", "epic"].includes(
      params.difficulty
    )
      ? params.difficulty
      : "all";

  const filteredTemplates = templates.filter((quest) => {
    const searchableText = [
      quest.title_zh,
      quest.title_en,
      quest.description_zh,
      quest.description_en,
    ].join(" ").toLowerCase();

    const matchesKeyword =
      !keyword || searchableText.includes(keyword);

    const matchesAttribute =
      selectedAttribute === "all" ||
      quest.primary_attribute === selectedAttribute;

    const matchesDifficulty =
      selectedDifficulty === "all" ||
      quest.difficulty === selectedDifficulty;

    return (
      matchesKeyword &&
      matchesAttribute &&
      matchesDifficulty
    );
  });

  const historyTotal = completedResult.count ?? 0;

  const totalPages = Math.max(
    1,
    Math.ceil(historyTotal / 20)
  );

  function historyHref(page: number) {
    const query = new URLSearchParams();

    if (typeof params.q === "string" && params.q) {
      query.set("q", params.q);
    }

    if (selectedAttribute !== "all") {
      query.set("attribute", selectedAttribute);
    }

    if (selectedDifficulty !== "all") {
      query.set("difficulty", selectedDifficulty);
    }

    query.set("historyPage", String(page));

    return `/quests?${query.toString()}#history`;
  }

  return (
    <div lang={getLocale(language)} className="mx-auto w-full max-w-5xl">

      {/* Page header */}

      <header className="mb-10 text-center">

        <Link
          href="/camp"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t("← 返回森林营地", "← Return to Camp")}
        </Link>

        <div className="my-5 text-5xl text-[#EAC477]">
          ✦
        </div>

        <h1 className="font-serif text-4xl text-[#EAC477]">
          {t("星辉委托板", "Soulstar Quest Board")}
        </h1>

        <p className="mt-3 text-[#F4E8D1]">
          {language === "zh" ? "Soulstar Quest Board" : "星辉委托板"}
        </p>

        <p className="mt-4 text-[#C4D49A]">
          {t("每一个微小的行动，都能点亮你的心灵星辰。", "Every small action can light a star within you.")}
        </p>

        <div className="mt-6 inline-block rounded-xl border border-[#EAC477]/40 bg-[#293447] px-6 py-3 text-[#EAC477]">
          {t("累计经验：", "Total XP: ")}{profile.xp} XP
        </div>

      </header>

      {/* Operation messages */}

      {params.error && (
        <p
          role="alert"
          className="mb-6 rounded-lg bg-red-100 p-4 text-red-700"
        >
          {t("操作暂时无法完成，请稍后重试。", "Unable to complete that action. Try again later.")}
        </p>
      )}

      {params.accepted === "1" && (
        <p
          role="status"
          className="mb-6 rounded-lg bg-[#365B48] p-4 text-[#F4E8D1]"
        >
          {t("委托已加入你的任务列表。", "Quest added to your list.")}
        </p>
      )}

      {params.completed === "1" && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-[#EAC477] bg-[#365B48] p-6 text-center"
        >
          <p className="text-3xl text-[#EAC477]">
            ✦
          </p>

          <h2 className="mt-2 text-xl font-semibold text-[#EAC477]">
            {t("委托已完成", "Quest Completed")}
          </h2>

          <p className="mt-2 text-[#F4E8D1]">
            {t("成长记录已保存，请查看你的冒险经验。", "Your growth has been recorded. Check your adventurer XP.")}
          </p>

          <Link
            href="/camp"
            className="mt-3 inline-block text-sm text-[#EAC477] hover:underline"
          >
            {t("查看角色成长 →", "View Character Growth →")}
          </Link>
        </div>
      )}

      {(params.updated === "edited" ||
        params.updated === "revoked") && (
        <p
          role="status"
          className="mb-6 rounded-lg bg-[#365B48] p-4 text-[#F4E8D1]"
        >
          {params.updated === "edited"
            ? t("委托修改已保存。", "Quest changes saved.")
            : t("完成记录已撤销，成长经验已重新计算。", "Completion revoked and growth XP recalculated.")}
        </p>
      )}

      {/* Create custom quest */}

      <div className="mb-6 flex justify-center">
        <Link
          href="/quests/create"
          className="rounded-xl border border-[#EAC477] bg-[#365B48] px-8 py-4 font-medium text-[#F4E8D1] hover:bg-[#527D49]"
        >
          {t("＋ 创建我的任务", "＋ Create a Quest")}
        </Link>
      </div>

      {/* Recurring quest management */}

      <div className="mb-6 text-center">
        <Link
          href="/quests/repeat"
          prefetch={false}
          className="text-sm text-[#EAC477] hover:underline"
        >
          {t("↻ 管理重复任务", "↻ Manage Recurring Quests")}
        </Link>
      </div>

      {/* Daily recommendations */}

        <DailyQuests acceptQuest={acceptQuest} language={language} />

      <div className="grid items-start gap-8 md:grid-cols-2">

        {/* Active personal quests */}

        <section className={panelStyle}>

          <h2 className="font-serif text-2xl font-semibold">
            {t("我的任务", "My Quests")}
          </h2>

          <p className="mt-2 text-sm">
            {t(`${activeQuests.length} 项进行中`, `${activeQuests.length} active`)}
          </p>

          <div className="mt-6 space-y-4">

            {activeQuests.length === 0 && (
              <p className="rounded-xl border border-dashed border-[#D6C4A6] p-8 text-center text-sm">
                {t("暂时没有进行中的任务。选择一项你愿意尝试的委托吧。", "No active quests yet. Choose one you would like to try.")}
              </p>
            )}

            {activeQuests.map((quest) => (
              <article
                key={quest.id}
                className={cardStyle}
              >

                <QuestDetails quest={quest} language={language} />

                {!quest.recurrence_id && (
                  <Link
                    href={`/quests/edit?questId=${quest.id}`}
                    prefetch={false}
                    className="mt-3 inline-block text-xs text-[#79664D] hover:underline"
                  >
                    {t("✎ 编辑委托", "✎ Edit Quest")}
                  </Link>
                )}

                <div className="mt-4 flex items-center gap-2">

                  <Link
                    href={`/quests/focus?questId=${quest.id}`}
                    prefetch={false}
                    className={`${buttonStyle} flex-1 text-center`}
                  >
                    {t("完成委托", "Complete Quest")}
                  </Link>

                  <Link
                    href={`/quests/focus?questId=${quest.id}`}
                    prefetch={false}
                    title={t("进入专注空间", "Open Focus Timer")}
                    aria-label={t("进入专注空间", "Open Focus Timer")}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#D6C4A6] text-lg text-[#79664D] hover:bg-[#365B48]/10"
                  >
                    ⏱
                  </Link>

                </div>

              </article>
            ))}

          </div>

        </section>

        {/* Quest library */}

        <section className={panelStyle}>

          <h2 className="font-serif text-2xl font-semibold">
            {t("任务库", "Quest Library")}
          </h2>

          <p className="mt-2 text-sm">
            {t("星境精灵的委托", "Quests from the Starland Spirit")}
          </p>

          <div className="mt-6 space-y-4">

            {/* Search and filter form */}

            <form
              action="/quests"
              method="get"
              className="space-y-3 rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4"
            >

              <input
                name="q"
                aria-label={t("搜索任务", "Search quests")}
                defaultValue={
                  typeof params.q === "string"
                    ? params.q
                    : ""
                }
                placeholder={t("搜索任务名称或行动目标...", "Search quest names or goals...")}
                className="w-full rounded-lg border border-[#D6C4A6] bg-white px-3 py-3 text-sm"
              />

              <select
                name="attribute"
                aria-label={t("筛选任务属性", "Filter by attribute")}
                defaultValue={selectedAttribute}
                className="w-full rounded-lg border border-[#D6C4A6] bg-white p-3 text-sm"
              >
                <option value="all">{t("全部属性", "All Attributes")}</option>
                {Object.entries(ATTRIBUTE_NAMES).map(([key, names]) => <option key={key} value={key}>{names[language]}</option>)}
              </select>

              <select
                name="difficulty"
                aria-label={t("筛选任务难度", "Filter by difficulty")}
                defaultValue={selectedDifficulty}
                className="w-full rounded-lg border border-[#D6C4A6] bg-white p-3 text-sm"
              >
                <option value="all">{t("全部难度", "All Difficulties")}</option>
                {Object.entries(DIFFICULTY_NAMES).map(([key, names]) => <option key={key} value={key}>{names[language]}</option>)}
              </select>

              <button
                type="submit"
                className={buttonStyle}
              >
                {t("搜索与筛选", "Search and Filter")}
              </button>

              <Link
                href="/quests"
                className="block text-center text-xs text-[#365B48] hover:underline"
              >
                {t("清除筛选条件", "Clear Filters")}
              </Link>

            </form>

            <p className="text-sm text-[#79664D]">
              {t(`找到 ${filteredTemplates.length} / ${templates.length} 项任务`, `${filteredTemplates.length} of ${templates.length} quests found`)}
            </p>

            {filteredTemplates.length === 0 && (
              <p className="py-6 text-center text-sm">
                {t("没有符合条件的委托，试试其他关键词吧。", "No matching quests. Try another search.")}
              </p>
            )}

            {filteredTemplates.map((quest) => {
              const accepted = acceptedIds.has(quest.id);

              return (
                <article
                  key={quest.id}
                  className={cardStyle}
                >

                  <QuestDetails quest={quest} language={language} />

                  <form
                    action={acceptQuest}
                    className="mt-4"
                  >

                    <input
                      type="hidden"
                      name="templateId"
                      value={quest.id}
                    />

                    <button
                      type="submit"
                      disabled={accepted}
                      className={buttonStyle}
                    >
                      {accepted
                        ? t("已接受委托", "Quest Accepted")
                        : t("接受委托", "Accept Quest")}
                    </button>

                  </form>

                </article>
              );
            })}

          </div>

        </section>

      </div>

      {/* Completed quest history */}

      <section
        id="history"
        className={`${panelStyle} mt-8 scroll-mt-6`}
      >

        <h2 className="font-serif text-2xl font-semibold">
          {t("已完成的委托", "Completed Quests")}
        </h2>

        <p className="mt-2 text-sm">
          {t(`全部成长记录 · 第 ${historyPage} 页`, `Growth history · Page ${historyPage}`)}
        </p>

        <div className="mt-6 space-y-3">

          {completedQuests.length === 0 && (
            <p className="py-4 text-center text-sm">
              {historyTotal === 0
                ? t("属于你的成长故事即将开始。", "Your growth story starts here.")
                : t("这一页没有成长记录。", "No growth records on this page.")}
            </p>
          )}

          {completedQuests.map((quest) => (
            <article
              key={quest.id}
              className={`${cardStyle} flex items-center justify-between gap-4`}
            >

              <div>

                <h3 className="font-medium">
                  ✓ {quest.template_id ? (language === "en" ? quest.title_en || quest.title_zh : quest.title_zh) : quest.title_zh}
                </h3>

                <p className="mt-1 text-xs">
                  {rewardDateFormatter.format(new Date(`${quest.reward_day}T12:00:00Z`))}
                  {" · "}
                  {ATTRIBUTE_NAMES[quest.primary_attribute]?.[language]}
                </p>

                <Link
                  href={`/quests/edit?questId=${quest.id}`}
                  prefetch={false}
                  className="mt-2 inline-block text-xs text-[#79664D] hover:underline"
                >
                  {t("↶ 撤销完成", "↶ Revoke Completion")}
                </Link>

              </div>

              <span className="shrink-0 font-semibold text-[#365B48]">
                +{quest.awarded_xp} XP
              </span>

            </article>
          ))}

          {/* History pagination */}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D6C4A6] pt-4">

            {historyPage > 1 ? (
              <Link
                href={historyHref(
                  Math.min(historyPage - 1, totalPages)
                )}
                prefetch={false}
                className="rounded-lg border border-[#D6C4A6] px-3 py-2 text-sm text-[#365B48] hover:bg-[#FFF8E9]"
              >
                {t("← 上一页", "← Previous")}
              </Link>
            ) : (
              <span />
            )}

            <div className="text-center">

              <p className="text-xs">
                {t(`第 ${historyPage} / ${totalPages} 页`, `Page ${historyPage} of ${totalPages}`)}
              </p>

              <p className="mt-1 text-xs">
                {t(`共 ${historyTotal} 项记录`, `${historyTotal} records total`)}
              </p>

            </div>

            {historyPage < totalPages ? (
              <Link
                href={historyHref(historyPage + 1)}
                prefetch={false}
                className="rounded-lg border border-[#D6C4A6] px-3 py-2 text-sm text-[#365B48] hover:bg-[#FFF8E9]"
              >
                {t("下一页 →", "Next →")}
              </Link>
            ) : (
              <span />
            )}

          </div>

        </div>

      </section>

      <footer className="mt-10 text-center text-sm italic text-[#84A86B]">
        {t("人生，就是你最伟大的冒险。", "Life is your greatest adventure.")}
      </footer>

    </div>
  );
}

export default function QuestPage({ searchParams }: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            Preparing quests... / 星境精灵正在整理委托...
          </p>
        }
      >
        <QuestContent searchParams={searchParams} />
      </Suspense>

    </main>
  );
}
