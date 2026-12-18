
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ATTRIBUTE_NAMES, DIFFICULTY_NAMES, getLocale, translate, type Language } from "@/lib/i18n";

type Recommendation = {
  template_id: string;
  title_zh: string;
  title_en: string;
  description_zh: string;
  description_en: string;
  difficulty: string;
  primary_attribute: string;
  raw_xp: number;
  already_active: boolean;
  completed_today: boolean;
};

type Props = {
  acceptQuest: (formData: FormData) => Promise<void>;
  language: Language;
};

const attributes: Record<
  string,
  { icon: string; color: string }
> = {
  str: {
    icon: "⚔️",
    color: "#A45E38",
  },
  int: {
    icon: "📖",
    color: "#38679B",
  },
  cha: {
    icon: "💜",
    color: "#795B99",
  },
  cre: {
    icon: "✨",
    color: "#89601F",
  },
  vit: {
    icon: "🌿",
    color: "#365B48",
  },
};

export default async function DailyQuests({
  acceptQuest,
  language,
}: Props) {
  const t = (zh: string, en: string) => translate(language, zh, en);
  await connection();

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_daily_quest_recommendations"
  );

  if (error) {
    console.warn("Daily quests:", error.code);

    return (
      <section className="mb-8 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">
        <h2 className="font-serif text-2xl">
          {t("今日星辉委托", "Today's Soulstar Quests")}
        </h2>
        <p className="mt-3 text-sm">
          {t("暂时无法读取今日推荐，请稍后刷新。", "Unable to load today's recommendations. Refresh and try again.")}
        </p>
      </section>
    );
  }

  const quests: Recommendation[] = data ?? [];

  const completedCount = quests.filter(
    (quest) => quest.completed_today
  ).length;

  return (
    <section lang={getLocale(language)} className="mb-8 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

      <header className="text-center">

        <p className="text-3xl text-[#AD8536]">
          ✦
        </p>

        <h2 className="mt-2 font-serif text-2xl font-semibold">
          {t("今日星辉委托", "Today's Soulstar Quests")}
        </h2>

        <p className="mt-1 text-sm">
          {language === "zh" ? "Daily Soulstar Quests" : "今日星辉委托"}
        </p>

        <p className="mt-3 text-sm leading-relaxed">
          {t("星境精灵为你准备了今日的成长灵感。选择你愿意尝试的行动，按照自己的节奏前进。", "The Starland Spirit has prepared ideas for your growth today. Choose an action you would like to try and move at your own pace.")}
        </p>

        <p className="mt-4 text-sm font-medium text-[#365B48]">
          {t("今日已完成推荐：", "Today's recommendations completed: ")}{completedCount} / {quests.length}
        </p>

      </header>

      {quests.length === 0 && (
        <p className="mt-6 text-center text-sm">
          {t("暂时没有可推荐的委托。", "No quests to recommend right now.")}
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        {quests.map((quest) => {
          const attr =
            attributes[quest.primary_attribute];

          const unavailable =
            quest.already_active ||
            quest.completed_today;

          return (
            <article
              key={quest.template_id}
              className="flex flex-col rounded-xl border border-[#D6C4A6] bg-[#FFF8E9] p-4"
            >

              <div
                className="text-xs font-medium"
                style={{ color: attr?.color }}
              >
                {attr?.icon} {ATTRIBUTE_NAMES[quest.primary_attribute]?.[language]}
              </div>

              <h3 className="mt-3 text-lg font-semibold">
                {language === "en" ? quest.title_en || quest.title_zh : quest.title_zh}
              </h3>

              <p className="mt-2 flex-1 text-sm leading-relaxed">
                {language === "en" ? quest.description_en || quest.description_zh : quest.description_zh}
              </p>

              <div className="mt-4 flex justify-between gap-2 text-xs">

                <span>
                  {DIFFICULTY_NAMES[quest.difficulty]?.[language]}
                </span>

                <span className="font-medium">
                  {t(`基础 ${quest.raw_xp} XP`, `Base ${quest.raw_xp} XP`)}
                </span>

              </div>

              <form
                action={acceptQuest}
                className="mt-4"
              >

                <input
                  type="hidden"
                  name="templateId"
                  value={quest.template_id}
                />

                <button
                  type="submit"
                  disabled={unavailable}
                  className="w-full rounded-lg bg-[#365B48] py-3 text-sm font-medium text-[#F4E8D1] hover:bg-[#527D49] disabled:cursor-not-allowed disabled:opacity-50"
                >

                  {quest.already_active
                    ? t("进行中", "Active")
                    : quest.completed_today
                      ? t("今日已完成 ✓", "Completed Today ✓")
                      : t("接受委托", "Accept Quest")}

                </button>

              </form>

            </article>
          );
        })}

      </div>

      <p className="mt-6 text-center text-xs">
        {t("推荐将在账户时区的每日午夜更新。不接受委托不会受到任何惩罚。", "Recommendations refresh at midnight in your account time zone. There is no penalty for skipping a quest.")}
      </p>

    </section>
  );
}
