
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ATTRIBUTE_NAMES, getLanguage, getLocale, translate } from "@/lib/i18n";

type Props = {
  searchParams: Promise<{ page?: string }>;
};

type JournalEvent = {
  id: string;
  event_type: string;
  occurred_at: string;
  payload: {
    title?: string;
    xp?: number;
    xp_change?: number;
    attribute?: string;
    from_level?: number;
    to_level?: number;
    backfilled?: boolean;
  };
};

function describeEvent(event: JournalEvent, language: "zh" | "en") {
  const p = event.payload;
  const t = (zh: string, en: string) => translate(language, zh, en);

  const increased =
    Number(p.to_level) > Number(p.from_level);

  switch (event.event_type) {

    case "birth":
      return {
        icon: "🌱",
        title: t("旅程的开始", "The Journey Begins"),
        description:
          t("你在永恒之境中苏醒，成为了一名冒险者。", "You awakened in EternalGlade and became an adventurer."),
      };

    case "quest_completed":
      return {
        icon: "📜",
        title: t("完成星辉委托", "Soulstar Quest Completed"),
        description: `${p.title} · +${p.xp} XP${
          p.backfilled ? t("（历史补录）", " (backfilled)") : ""
        }`,
      };

    case "player_level":
      return {
        icon: "✦",
        title: increased
          ? t("冒险者等级提升", "Adventurer Level Up")
          : t("冒险者等级调整", "Adventurer Level Adjusted"),
        description:
          `Lv.${p.from_level} → Lv.${p.to_level}`,
      };

    case "attribute_level":
      return {
        icon: "✨",
        title: increased
          ? t("心灵星辉成长", "Soulstar Growth")
          : t("心灵星辉调整", "Soulstar Adjusted"),
        description:
          `${ATTRIBUTE_NAMES[p.attribute ?? ""]?.[language] ?? ""} · ` +
          `Lv.${p.from_level} → Lv.${p.to_level}`,
      };

    case "title_unlocked":
      return {
        icon: "🏅",
        title: t("获得新的荣誉", "New Honor Earned"),
        description: t(`首次获得称号「${p.title}」。`, `First earned the title “${p.title}.”`),
      };

    case "quest_revoked": {
      const change = Number(p.xp_change ?? 0);

      return {
        icon: "↶",
        title: t("回溯成长记录", "Growth Record Reversed"),
        description:
          t(`撤销「${p.title}」 · 经验净变化 ${change > 0 ? "+" : ""}${change} XP`, `Revoked “${p.title}” · Net XP change ${change > 0 ? "+" : ""}${change} XP`),
      };
    }

    default:
      return {
        icon: "✦",
        title: t("成长记录", "Growth Record"),
        description: "",
      };
  }
}

async function JournalContent({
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
      .select("id, nickname, reward_timezone, preferred_language")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.warn("Journal profile:", profileError);

    return (
      <p className="text-center text-[#F4E8D1]">
        暂时无法读取角色资料。 Unable to load your character profile.
      </p>
    );
  }

  if (!profile) redirect("/camp");
  const language = getLanguage(profile.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);

  // Pagination

  const page =
    typeof params.page === "string" &&
    /^\d{1,6}$/.test(params.page)
      ? Math.max(1, Number(params.page))
      : 1;

  const pageSize = 30;
  const start = (page - 1) * pageSize;

  // Read private journal records

  const { data, error, count } = await supabase
    .from("adventure_journal")
    .select("*", { count: "exact" })
    .eq("player_id", user.id)
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .range(start, start + pageSize - 1);

  if (error) {
    console.warn("Adventure journal:", error);

    return (
      <p className="text-center text-[#F4E8D1]">
        {t("暂时无法读取冒险日志，请刷新页面。", "Unable to load your journal. Refresh the page and try again.")}
      </p>
    );
  }

  const events = (data ?? []) as JournalEvent[];

  const total = count ?? 0;
  const totalPages = Math.max(
    1,
    Math.ceil(total / pageSize)
  );

  if (page > totalPages) {
    redirect(`/journal?page=${totalPages}`);
  }

  // Format dates using the player's timezone

  const dateFormatter = new Intl.DateTimeFormat(
    getLocale(language),
    {
      timeZone: profile.reward_timezone,
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );

  const timeFormatter = new Intl.DateTimeFormat(
    getLocale(language),
    {
      timeZone: profile.reward_timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }
  );

  // Group records by date

  const groups = new Map<string, JournalEvent[]>();

  for (const event of events) {

    const day = dateFormatter.format(
      new Date(event.occurred_at)
    );

    const group = groups.get(day) ?? [];

    group.push(event);

    groups.set(day, group);
  }

  return (
    <div lang={getLocale(language)} className="mx-auto w-full max-w-3xl space-y-8">

      <header className="space-y-4 text-center">

        <Link
          href="/camp"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t("← 返回森林营地", "← Return to Camp")}
        </Link>

        <p className="text-5xl text-[#EAC477]">📖</p>

        <h1 className="font-serif text-4xl text-[#EAC477]">
          {t("冒险日志", "Adventure Journal")}
        </h1>

        <p className="text-[#F4E8D1]">
          {language === "zh" ? "Adventure Journal" : "冒险日志"}
        </p>

        <p className="text-sm text-[#C4D49A]">
          {t("时间会记得你走过的每一步。", "Time remembers every step you take.")}
        </p>

      </header>

      <section className="rounded-2xl border border-[#EAC477]/40 bg-[#293447] p-6 text-center">

        <p className="text-lg text-[#EAC477]">
          {t(`${profile.nickname} 的成长故事`, `${profile.nickname}'s Growth Story`)}
        </p>

        <p className="mt-3 text-sm text-[#F4E8D1]">
          {t(`已记录 ${total} 个成长时刻`, `${total} moments recorded`)}
        </p>

        <p className="mt-2 text-xs text-[#84A86B]">
          {t("🔒 仅自己可见", "🔒 Only visible to you")}
        </p>

      </section>

      {events.length === 0 && (
        <p className="py-10 text-center text-[#F4E8D1]">
          {t("你的成长故事即将开始。", "Your growth story starts here.")}
        </p>
      )}

      {Array.from(groups.entries()).map(
        ([day, dayEvents]) => (

          <section
            key={day}
            className="rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]"
          >

            <h2 className="font-serif text-xl font-semibold">
              {day}
            </h2>

            <div className="ml-4 mt-6 space-y-6 border-l border-[#D6C4A6]">

              {dayEvents.map((event) => {

                const detail = describeEvent(event, language);

                return (
                  <article
                    key={event.id}
                    className="relative pl-8"
                  >

                    <span className="absolute -left-4 top-0 flex h-8 w-8 items-center justify-center rounded-full border border-[#D6C4A6] bg-[#FFF8E9]">
                      {detail.icon}
                    </span>

                    <div className="rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4">

                      <div className="flex flex-wrap items-center justify-between gap-2">

                        <h3 className="font-semibold">
                          {detail.title}
                        </h3>

                        <time
                          dateTime={event.occurred_at}
                          aria-label={t(`发生时间 ${timeFormatter.format(new Date(event.occurred_at))}`, `Occurred at ${timeFormatter.format(new Date(event.occurred_at))}`)}
                          className="text-xs text-[#79664D]"
                        >
                          {timeFormatter.format(
                            new Date(event.occurred_at)
                          )}
                        </time>

                      </div>

                      <p className="mt-3 text-sm leading-relaxed">
                        {detail.description}
                      </p>

                    </div>

                  </article>
                );
              })}

            </div>

          </section>
        )
      )}

      <div className="flex items-center justify-between gap-3 text-[#EAC477]">

        {page > 1 ? (
          <Link href={`/journal?page=${page - 1}`}>
            {t("← 上一页", "← Previous")}
          </Link>
        ) : (
          <span />
        )}

        <p className="text-sm">
          {t(`第 ${page} / ${totalPages} 页`, `Page ${page} of ${totalPages}`)}
        </p>

        {page < totalPages ? (
          <Link href={`/journal?page=${page + 1}`}>
            {t("下一页 →", "Next →")}
          </Link>
        ) : (
          <span />
        )}

      </div>

      <footer className="text-center text-sm italic text-[#84A86B]">
        {t("人生，就是你最伟大的冒险。", "Life is your greatest adventure.")}
      </footer>

    </div>
  );
}

export default function JournalPage({
  searchParams,
}: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            正在翻阅你的冒险日志... Opening your journal...
          </p>
        }
      >
        <JournalContent searchParams={searchParams} />
      </Suspense>

    </main>
  );
}
