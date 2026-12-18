
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ATTRIBUTE_NAMES, getLanguage, getLocale, translate } from "@/lib/i18n";

type Props = {
  searchParams: Promise<{
    questId?: string;
    error?: string;
  }>;
};

const attributes = [
  { value: "str" },
  { value: "int" },
  { value: "cha" },
  { value: "cre" },
  { value: "vit" },
];

const inputStyle =
  "w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3 text-[#594637]";

const buttonStyle =
  "w-full rounded-xl bg-[#365B48] py-4 font-medium text-[#F4E8D1] hover:bg-[#527D49]";

function isQuestId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

// Save changes or revoke completion

async function manageQuest(formData: FormData) {
  "use server";

  const questId = formData.get("questId");
  const action = formData.get("action");

  if (!isQuestId(questId)) {
    redirect("/quests");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  if (action === "edit") {

    const xp = Number(formData.get("xp") ?? 0);

    const { error } = await supabase.rpc(
      "edit_quest",
      {
        p_quest_id: questId,
        p_title: String(formData.get("title") ?? ""),
        p_description: String(
          formData.get("description") ?? ""
        ),
        p_difficulty: String(
          formData.get("difficulty") ?? ""
        ),
        p_primary_attribute: String(
          formData.get("primary") ?? ""
        ),
        p_secondary_attribute:
          String(formData.get("secondary") ?? "") || null,
        p_raw_xp: Number.isInteger(xp) ? xp : null,
      }
    );

    if (error) {
      console.warn("Edit quest:", error);
      redirect(`/quests/edit?questId=${questId}&error=1`);
    }

  } else if (action === "revoke") {

    const { error } = await supabase.rpc(
      "revoke_quest_completion",
      { p_quest_id: questId }
    );

    if (error) {
      console.warn("Revoke quest:", error);
      redirect(`/quests/edit?questId=${questId}&error=1`);
    }

  } else {

    redirect("/quests");

  }

  revalidatePath("/quests");
  revalidatePath("/camp");
  revalidatePath("/quests/repeat");

  redirect(
    action === "revoke"
      ? "/quests?updated=revoked"
      : "/quests?updated=edited"
  );
}

async function EditContent({ searchParams }: Props) {
  await connection();

  const params = await searchParams;
  const questId = params.questId;

  if (!isQuestId(questId)) {
    redirect("/quests");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email_confirmed_at) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("preferred_language")
    .eq("id", user.id)
    .maybeSingle();
  const language = getLanguage(profile?.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);

  const { error: syncError } = await supabase.rpc(
    "sync_recurring_quests"
  );

  if (syncError) {
    console.warn("Quest sync:", syncError);
    redirect("/quests?error=sync");
  }

  const { data: quest, error } = await supabase
    .from("player_quests")
    .select("*")
    .eq("id", questId)
    .eq("player_id", user.id)
    .maybeSingle();

  if (error || !quest) {
    redirect("/quests");
  }

  const completed = quest.status === "completed";
  const custom = quest.template_id === null;
  const recurring = quest.recurrence_id !== null;

  const editable =
    quest.status === "active" && !recurring;

  return (
    <div lang={getLocale(language)} className="mx-auto w-full max-w-xl space-y-8">

      <header className="space-y-4 text-center">

        <Link
          href="/quests"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t("← 返回星辉委托板", "← Back to Quest Board")}
        </Link>

        <p className="text-4xl text-[#EAC477]">✦</p>

        <h1 className="font-serif text-3xl text-[#EAC477]">
          {completed ? t("回溯成长记录", "Revoke Completion") : t("编辑星辉委托", "Edit Quest")}
        </h1>

        <p className="text-[#F4E8D1]">
          {quest.template_id ? (language === "en" ? quest.title_en || quest.title_zh : quest.title_zh) : quest.title_zh}
        </p>

      </header>

      <section className="space-y-6 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637]">

        {params.error && (
          <p
            role="alert"
            className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
          >
            {t("暂时无法保存操作，请检查任务资料与状态。", "Unable to save changes. Check the quest details and status.")}
          </p>
        )}

        {completed ? (

          <div className="space-y-5">

            <h2 className="text-xl font-semibold">
              {t("撤销任务完成", "Revoke Quest Completion")}
            </h2>

            <p className="text-sm">
              {t("原本获得的奖励：", "Original reward: ")}{quest.awarded_xp} XP
            </p>

            <p className="text-sm">
              {t("完成日期：", "Completion date: ")}{new Intl.DateTimeFormat(getLocale(language), { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }).format(new Date(`${quest.reward_day}T12:00:00Z`))}
            </p>

            <p className="text-sm leading-relaxed">
              {t("撤销后，系统将重新计算原完成日期的经验。尚未过期且没有冲突的任务会恢复为进行中。撤销可能改变角色等级，但不会产生额外惩罚。", "XP for the original completion date will be recalculated. Unexpired quests without conflicts will return to active status. This may change your level, with no extra penalty.")}
            </p>

            <form action={manageQuest} className="space-y-3">

              <input
                type="hidden"
                name="questId"
                value={quest.id}
              />

              <input
                type="hidden"
                name="action"
                value="revoke"
              />

              <button
                type="submit"
                className="w-full rounded-xl border border-[#A45E38] py-4 font-medium text-[#A45E38] hover:bg-[#A45E38]/10"
              >
                {t("确认撤销完成记录", "Confirm Revoke")}
              </button>

              <Link
                href="/quests"
                className="block text-center text-sm"
              >
                {t("取消", "Cancel")}
              </Link>

            </form>

          </div>

        ) : editable ? (

          <form action={manageQuest} className="space-y-5">

            <input
              type="hidden"
              name="questId"
              value={quest.id}
            />

            <input
              type="hidden"
              name="action"
              value="edit"
            />

            {custom && (
              <div>
                <label htmlFor="title" className="mb-2 block">
                  {t("任务名称", "Quest Name")}
                </label>

                <input
                  id="title"
                  name="title"
                  defaultValue={quest.title_zh}
                  required
                  maxLength={100}
                  className={inputStyle}
                />
              </div>
            )}

            <div>
              <label
                htmlFor="description"
                className="mb-2 block"
              >
                {t("行动目标", "Goal")}
              </label>

              <textarea
                id="description"
                name="description"
                defaultValue={quest.description_zh}
                maxLength={1000}
                rows={4}
                className={inputStyle}
              />
            </div>

            {custom && (
              <>

                <div>
                  <label
                    htmlFor="difficulty"
                    className="mb-2 block"
                  >
                    {t("任务难度", "Difficulty")}
                  </label>

                  <select
                    id="difficulty"
                    name="difficulty"
                    defaultValue={quest.difficulty}
                    className={inputStyle}
                  >
                    <option value="easy">
                      {t("简单（5–15 XP）", "Easy (5–15 XP)")}
                    </option>
                    <option value="growth">
                      {t("成长（20–50 XP）", "Growth (20–50 XP)")}
                    </option>
                    <option value="epic">
                      {t("史诗（75–150 XP）", "Epic (75–150 XP)")}
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="primary"
                    className="mb-2 block"
                  >
                    {t("主要属性", "Primary Attribute")}
                  </label>

                  <select
                    id="primary"
                    name="primary"
                    defaultValue={quest.primary_attribute}
                    className={inputStyle}
                  >
                    {attributes.map((attribute) => (
                      <option
                        key={attribute.value}
                        value={attribute.value}
                      >
                        {ATTRIBUTE_NAMES[attribute.value][language]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="secondary"
                    className="mb-2 block"
                  >
                    {t("次要属性", "Secondary Attribute")}
                  </label>

                  <select
                    id="secondary"
                    name="secondary"
                    defaultValue={
                      quest.secondary_attribute ?? ""
                    }
                    className={inputStyle}
                  >
                    <option value="">{t("无次要属性", "No secondary attribute")}</option>

                    {attributes.map((attribute) => (
                      <option
                        key={attribute.value}
                        value={attribute.value}
                      >
                        {ATTRIBUTE_NAMES[attribute.value][language]}
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-xs">
                    {t("主要与次要属性不能相同。", "Primary and secondary attributes must be different.")}
                  </p>
                </div>

                <div>
                  <label htmlFor="xp" className="mb-2 block">
                    {t("基础经验", "Base XP")}
                  </label>

                  <input
                    id="xp"
                    name="xp"
                    type="number"
                    min={5}
                    max={150}
                    step={1}
                    required
                    defaultValue={quest.raw_xp}
                    className={inputStyle}
                  />

                  <p className="mt-2 text-xs">
                    {t("经验必须符合当前任务难度的范围。", "XP must fall within the selected difficulty range.")}
                  </p>
                </div>

              </>
            )}

            {!custom && (
              <p className="text-xs">
                {t("预设任务可以调整个人行动目标，但不会改变原始属性与奖励。", "You can adjust the personal goal for a system quest, but its attributes and reward stay the same.")}
              </p>
            )}

            <button
              type="submit"
              className={buttonStyle}
            >
              {t("保存任务修改", "Save Quest Changes")}
            </button>

          </form>

        ) : (

          <p className="text-sm">
            {recurring
              ? t("重复计划中的任务暂不支持单独编辑。", "Quests in a recurring plan cannot be edited individually.")
              : t("该任务已经结束，无法继续编辑。", "This quest has ended and can no longer be edited.")}
          </p>

        )}

      </section>

    </div>
  );
}

export default function EditPage({ searchParams }: Props) {
  return (
    <main className="min-h-screen bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-center text-[#EAC477]">
            正在读取星辉委托... Loading quest...
          </p>
        }
      >
        <EditContent searchParams={searchParams} />
      </Suspense>

    </main>
  );
}
