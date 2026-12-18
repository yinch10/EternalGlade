
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getLevelProgress } from "@/lib/game/growth";
import { getLanguage, getLocale, translate } from "@/lib/i18n";

type Props = {
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

type TitleDefinition = {
  id: string;
  title_zh: string;
  title_en: string;
  icon: string;
  required_level: number;
  required_xp: number;
};

type PlayerTitle = {
  title_id: string;
  first_unlocked_at: string;
};

// Equip or unequip a title

async function changeTitle(formData: FormData) {
  "use server";

  const titleId = String(
    formData.get("titleId") ?? ""
  );

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { error } = await supabase.rpc(
    "equip_title",
    {
      p_title_id: titleId || null,
    }
  );

  if (error) {
    console.warn("Equip title:", error);
    redirect("/honors?error=1");
  }

  revalidatePath("/honors");
  revalidatePath("/camp");

  redirect("/honors?success=1");
}

async function HonorsContent({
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

  // Read player profile

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select(
        "id, nickname, xp, equipped_title_id, reward_timezone, preferred_language"
      )
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    console.warn("Honor profile:", profileError);

    return (
      <p className="text-center text-[#F4E8D1]">
        暂时无法读取角色资料。 Unable to load your character profile.
      </p>
    );
  }

  if (!profile) {
    redirect("/camp");
  }

  const language = getLanguage(profile.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);

  // Read title definitions and unlock history

  const [definitionsResult, historyResult] =
    await Promise.all([

      supabase
        .from("title_definitions")
        .select("*")
        .order("required_level"),

      supabase
        .from("player_titles")
        .select("title_id, first_unlocked_at")
        .eq("player_id", user.id),

    ]);

  if (
    definitionsResult.error ||
    historyResult.error
  ) {
    console.warn(
      "Honor lookup:",
      definitionsResult.error,
      historyResult.error
    );

    return (
      <p className="text-center text-[#F4E8D1]">
        暂时无法读取荣誉记录。 Unable to load honor records.
      </p>
    );
  }

  const titles: TitleDefinition[] =
    definitionsResult.data ?? [];

  const history: PlayerTitle[] =
    historyResult.data ?? [];

  const unlockedDates = new Map(
    history.map((item) => [
      item.title_id,
      item.first_unlocked_at,
    ])
  );

  const xp = Number(profile.xp);

  const level =
    getLevelProgress(xp).level;

  const availableTitles = titles.filter(
    (title) =>
      unlockedDates.has(title.id) &&
      xp >= title.required_xp
  );

  const equippedTitle = availableTitles.find(
    (title) =>
      title.id === profile.equipped_title_id
  );

  const nextTitle = titles.find(
    (title) => title.required_xp > xp
  );

  const buttonStyle =
    "w-full rounded-lg bg-[#365B48] py-3 text-sm font-medium text-[#F4E8D1] hover:bg-[#527D49]";

  return (
    <div lang={getLocale(language)} className="mx-auto w-full max-w-4xl space-y-8">

      {/* Header */}

      <header className="space-y-4 text-center">

        <Link
          href="/camp"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t("← 返回森林营地", "← Return to Camp")}
        </Link>

        <p className="text-5xl text-[#EAC477]">
          ✦
        </p>

        <h1 className="font-serif text-4xl text-[#EAC477]">
          {t("荣誉殿堂", "Hall of Honors")}
        </h1>

        <p className="text-[#F4E8D1]">
          {language === "zh" ? "Hall of Honors" : ""}
        </p>

        <p className="text-sm text-[#C4D49A]">
          {t("每一枚荣誉，都是你曾经努力前行的证明。", "Every honor is proof of how far your efforts have carried you.")}
        </p>

      </header>

      {/* Player information */}

      <section className="rounded-2xl border border-[#EAC477] bg-[#293447] p-6 text-center">

        <p className="text-sm text-[#84A86B]">
          {t("冒险者", "Adventurer")} Lv.{level}
        </p>

        <h2 className="mt-3 text-2xl text-[#F4E8D1]">
          {profile.nickname}
        </h2>

        <div className="mt-4 inline-block rounded-lg border border-[#EAC477]/40 px-6 py-3 text-[#EAC477]">

          {equippedTitle
            ? `${equippedTitle.icon} ${language === "en" ? equippedTitle.title_en || equippedTitle.title_zh : equippedTitle.title_zh}`
            : t("尚未佩戴称号", "No title equipped")}

        </div>

        <p className="mt-4 text-sm text-[#F4E8D1]">
          {t("当前可用称号：", "Available titles: ")}{availableTitles.length} / {titles.length}
        </p>

        <p className="mt-2 text-xs text-[#84A86B]">
          {t("曾经获得：", "Honors earned: ")}{history.length}
        </p>

      </section>

      {/* Next milestone */}

      {nextTitle && (
        <section className="rounded-2xl border border-[#EAC477]/30 bg-[#293447] p-5 text-center">

          <p className="text-sm text-[#EAC477]">
            {t("下一项荣誉", "Next Honor")}
          </p>

          <p className="mt-2 text-lg text-[#F4E8D1]">
            Lv.{nextTitle.required_level}
          </p>

          <p className="mt-2 text-sm text-[#84A86B]">
            {t("还需要 ", "Need ")}{
              Math.max(
                0,
                nextTitle.required_xp - xp
              ).toFixed(2)
            } XP
          </p>

        </section>
      )}

      {/* Operation messages */}

      {params.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-100 p-4 text-red-700"
        >
          {t("暂时无法佩戴称号，请检查解锁资格。", "Unable to equip this title. Check that it is unlocked.")}
        </p>
      )}

      {params.success && (
        <p
          role="status"
          className="rounded-lg bg-[#365B48] p-4 text-[#F4E8D1]"
        >
          {t("称号佩戴状态已更新。", "Title updated.")}
        </p>
      )}

      {/* Title collection */}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        {titles.map((title) => {

          const firstUnlockedAt =
            unlockedDates.get(title.id);

          const discovered =
            firstUnlockedAt !== undefined;

          const available =
            discovered &&
            xp >= title.required_xp;

          const equipped =
            available &&
            title.id === profile.equipped_title_id;

          return (
            <article
              key={title.id}
              className={`flex flex-col rounded-2xl border p-5 text-center ${
                available
                  ? "border-[#EAC477] bg-[#F4E8D1] text-[#594637]"
                  : "border-[#495568] bg-[#293447] text-[#A3AAB8]"
              }`}
            >

              <p className="text-5xl">
                {discovered ? title.icon : "🔒"}
              </p>

              <h3 className="mt-4 font-serif text-xl font-semibold">
                {discovered
                  ? (language === "en" ? title.title_en || title.title_zh : title.title_zh)
                  : t("未知荣誉", "Unknown Honor")}
              </h3>

              <p className="mt-2 text-xs">
                {discovered ? (language === "zh" ? title.title_en : "") : "???"}
              </p>

              <p className="mt-4 text-sm">
                {t("解锁条件：", "Unlocks at ")}Lv.{title.required_level}
              </p>

              <div className="mt-3 flex-1">

                {firstUnlockedAt && (
                  <p className="text-xs">
                    {t("首次获得：", "First earned: ")}
                    {new Intl.DateTimeFormat(getLocale(language), {
                      timeZone: profile.reward_timezone,
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    }).format(
                      new Date(firstUnlockedAt)
                    )}
                  </p>
                )}

                {discovered && !available && (
                  <p className="mt-2 text-xs">
                    {t("等级不足，暂时无法佩戴。", "Level too low to equip this title.")}
                  </p>
                )}

              </div>

              {available ? (

                <form
                  action={changeTitle}
                  className="mt-5"
                >

                  <input
                    type="hidden"
                    name="titleId"
                    value={equipped ? "" : title.id}
                  />

                  {equipped && (
                    <p className="mb-3 text-sm font-medium text-[#365B48]">
                      {t("✓ 当前佩戴", "✓ Equipped")}
                    </p>
                  )}

                  <button
                    type="submit"
                    className={buttonStyle}
                  >
                    {equipped
                      ? t("卸下称号", "Unequip Title")
                      : t("佩戴称号", "Equip Title")}
                  </button>

                </form>

              ) : (

                <div className="mt-5 rounded-lg border border-[#495568] py-3 text-sm">
                  {discovered
                    ? t("暂时锁定", "Locked")
                    : t("尚未解锁", "Not Yet Unlocked")}
                </div>

              )}

            </article>
          );
        })}

      </section>

      <footer className="text-center text-sm italic text-[#84A86B]">
        {t("荣誉不是终点，而是旅途中留下的星光。", "Honors are starlight left along the journey, not the destination.")}
      </footer>

    </div>
  );
}

export default function HonorsPage({
  searchParams,
}: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            正在整理你的荣誉... Organizing your honors...
          </p>
        }
      >
        <HonorsContent searchParams={searchParams} />
      </Suspense>

    </main>
  );
}
