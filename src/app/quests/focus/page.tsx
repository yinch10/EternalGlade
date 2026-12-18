
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import FocusTimer, {
  type TimerSnapshot,
} from "@/components/focus-timer";
import { getLanguage, getLocale, translate } from "@/lib/i18n";

type Props = {
  searchParams: Promise<{
    questId?: string;
    error?: string;
  }>;
};

// Complete the quest and receive XP
async function completeQuest(formData: FormData) {
  "use server";

  const questId = formData.get("questId");

  if (
    typeof questId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(questId)
  ) {
    redirect("/quests");
  }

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

  const { error } = await supabase.rpc(
    "complete_quest",
    {
      p_quest_id: questId,
    }
  );

  if (error) {
    console.warn("Complete quest:", error);

    redirect(
      `/quests/focus?questId=${questId}&error=complete`
    );
  }

  revalidatePath("/quests");
  revalidatePath("/camp");

  redirect("/quests?completed=1");
}

async function FocusContent({
  searchParams,
}: Props) {
  await connection();

  const params = await searchParams;
  const questId = params.questId;

  if (
    typeof questId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(questId)
  ) {
    redirect("/quests");
  }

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

  const { data: profile } = await supabase
    .from("profiles")
    .select("preferred_language, species")
    .eq("id", user.id)
    .maybeSingle();
  const language = getLanguage(profile?.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);

const { error: expiryError } = await supabase.rpc(
  "sync_recurring_quests"
);

if (expiryError) {
  console.warn("Expire quests:", expiryError);
  redirect("/quests?error=expiry");
}
  const { data: quest, error: questError } =
    await supabase
      .from("player_quests")
      .select(
        "id, title_zh, title_en, description_zh, description_en, template_id, raw_xp"
      )
      .eq("id", questId)
      .eq("player_id", user.id)
      .eq("status", "active")
      .maybeSingle();

  if (questError || !quest) {
    redirect("/quests");
  }

  const { data, error } = await supabase.rpc(
    "control_focus_timer",
    {
      p_quest_id: questId,
      p_action: "read",
      p_target_minutes: null,
    }
  );

  if (error) {
    console.warn("Read focus timer:", error);
  }

  return (
    <div lang={getLocale(language)} className="w-full max-w-lg space-y-8">

      {data && !error ? (
        <FocusTimer
          key={quest.id}
          questId={quest.id}
          questTitle={quest.template_id === null || language === "zh" ? quest.title_zh : quest.title_en || quest.title_zh}
          initialTimer={data as TimerSnapshot}
          language={language}
          playerSpecies={profile?.species ?? null}
        />
      ) : (
        <div className="space-y-4 text-center">

          <Link
            href="/quests"
            className="text-sm text-[#84A86B]"
          >
            {t("← 返回星辉委托板", "← Back to Quest Board")}
          </Link>

          <h1 className="text-2xl text-[#EAC477]">
            {quest.template_id === null || language === "zh" ? quest.title_zh : quest.title_en || quest.title_zh}
          </h1>

          <p className="text-sm text-[#F4E8D1]">
            {t("暂时无法读取计时器。你仍然可以手动确认任务完成。", "Unable to load the timer. You can still confirm quest completion manually.")}
          </p>

        </div>
      )}

      <section className="space-y-4 rounded-2xl border border-[#EAC477]/40 bg-[#293447] p-6 text-center">

        <h2 className="font-serif text-xl text-[#EAC477]">{t("完成你的委托", "Complete Your Quest")}</h2>

        <p className="text-sm leading-relaxed text-[#F4E8D1]">
          {quest.template_id === null || language === "zh" ? quest.description_zh : quest.description_en || quest.description_zh}
        </p>

        <p className="text-sm text-[#EAC477]">
          {t("基础奖励：", "Base reward: ")}{quest.raw_xp} XP
        </p>

        <p className="text-xs leading-relaxed text-[#C4D49A]">
          {t("按照自己的节奏前进。无需等待计时结束，只要你已经完成现实中的行动，就可以确认领取成长经验。", "Move at your own pace. You do not need to wait for the timer to end. Once you have completed the real-world action, confirm it to receive growth XP.")}
        </p>

        {params.error === "complete" && (
          <p
            role="alert"
            className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
          >
            {t("暂时无法完成委托，请稍后重试。", "Unable to complete the quest right now. Try again later.")}
          </p>
        )}

        <form action={completeQuest}>

          <input
            type="hidden"
            name="questId"
            value={quest.id}
          />

          <button
            type="submit"
            className="w-full rounded-xl border border-[#EAC477] bg-[#365B48] py-4 font-medium text-[#F4E8D1] transition-colors hover:bg-[#527D49]"
          >
            {t("✦ 确认完成委托", "✦ Confirm Quest Completion")}
          </button>

        </form>

        <p className="text-xs text-[#84A86B]">
          {t("实际经验奖励将根据每日经验软上限计算。", "The final XP reward follows the daily XP soft cap.")}
        </p>

      </section>

    </div>
  );
}

export default function FocusPage({
  searchParams,
}: Props) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-[#EAC477]">
            正在准备心灵专注空间... Preparing focus timer...
          </p>
        }
      >
        <FocusContent
          searchParams={searchParams}
        />
      </Suspense>

    </main>
  );
}
