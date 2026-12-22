
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ATTRIBUTE_NAMES, getLanguage, getLocale, translate } from "@/lib/i18n";

const attributes = [
  { value: "str" },
  { value: "int" },
  { value: "cha" },
  { value: "cre" },
  { value: "vit" },
];

const inputStyle =
  "w-full rounded-lg border border-[#D6C4A6] bg-[#FFF8E9] px-4 py-3 text-[#594637] outline-none focus:ring-2 focus:ring-[#84A86B]";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

async function createCustomQuest(formData: FormData) {
  "use server";

  const title = String(
    formData.get("title") ?? ""
  ).trim();

  const description = String(
    formData.get("description") ?? ""
  ).trim();

  const difficulty = String(
    formData.get("difficulty") ?? ""
  );

  const primary = String(
    formData.get("primary") ?? ""
  );

  const secondary = String(
    formData.get("secondary") ?? ""
  );

  const xpInput = String(
    formData.get("xp") ?? ""
  ).trim();

  const xp =
    xpInput === "" ? null : Number(xpInput);

  if (
    !title ||
    title.length > 100 ||
    description.length > 1000 ||
    primary === secondary ||
    (xp !== null &&
      (!Number.isInteger(xp) || xp < 5 || xp > 150))
  ) {
    redirect("/quests/create?error=invalid");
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
  "create_typed_quest",
  {
    p_title: title,
    p_description: description,
    p_difficulty: difficulty,
    p_primary_attribute: primary,
    p_secondary_attribute: secondary || null,
    p_raw_xp: xp,
    p_quest_type: String(
      formData.get("questType") ?? "ordinary"
    ),
  }
);

  if (error) {
    console.warn("Create custom quest:", error.code);
    redirect("/quests/create?error=create");
  }

  revalidatePath("/quests");
  redirect("/quests?accepted=1");
}

async function CreateQuestContent({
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
      .select("id, preferred_language")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    return (
      <p className="text-[#F4E8D1]">
        暂时无法读取角色资料，请稍后重试。 Unable to load your profile. Try again later.
      </p>
    );
  }

  if (!profile) redirect("/camp");
  const language = getLanguage(profile.preferred_language);
  const t = (zh: string, en: string) => translate(language, zh, en);

  return (
    <section lang={getLocale(language)} className="w-full max-w-xl">

      <header className="mb-8 text-center">

        <Link
          href="/quests"
          className="text-sm text-[#84A86B] hover:underline"
        >
          {t("← 返回星辉委托板", "← Back to Quest Board")}
        </Link>

        <p className="my-5 text-5xl text-[#EAC477]">
          ✦
        </p>

        <h1 className="font-serif text-3xl text-[#EAC477]">
          {t("创造你的冒险", "Create Your Adventure")}
        </h1>

        <p className="mt-3 text-[#F4E8D1]">
          {language === "zh" ? "Create Your Own Quest" : "创造你的委托"}
        </p>

        <p className="mt-3 text-sm text-[#C4D49A]">
          {t("属于你的旅程，由你自己决定。", "Your journey is yours to shape.")}
        </p>

      </header>

      <form
        action={createCustomQuest}
        className="space-y-6 rounded-2xl border border-[#EAC477] bg-[#F4E8D1] p-6 text-[#594637] md:p-8"
      >

        <div>
          <label htmlFor="title" className="mb-2 block font-medium">
            {t("任务名称", "Quest Name")}
          </label>

          <input
            id="title"
            name="title"
            placeholder={t("例如：开发 EternalGlade", "Example: Build EternalGlade")}
            required
            maxLength={100}
            className={inputStyle}
          />
        </div>

        <div>
          <label htmlFor="description" className="mb-2 block font-medium">
            {t("行动目标（选填）", "Goal (optional)")}
          </label>

          <textarea
            id="description"
            name="description"
            placeholder={t("例如：专注编程60分钟。", "Example: Focus on coding for 60 minutes.")}
            rows={4}
            maxLength={1000}
            className={inputStyle}
          />
        </div>

       
<div>
  <label
    htmlFor="questType"
    className="mb-2 block font-medium"
  >
    {t("任务类型", "Quest Type")}
  </label>

  <select
    id="questType"
    name="questType"
    defaultValue="ordinary"
    className={inputStyle}
  >
    <option value="daily">
      {t("每日任务（当天午夜结束）", "Daily (ends at midnight)")}
    </option>

    <option value="ordinary">
      {t("普通任务（无完成期限）", "Regular (no deadline)")}
    </option>

    <option value="long_term">
      {t("长期任务（跨多日目标）", "Long-term (spans multiple days)")}
    </option>
  </select>

  <p className="mt-2 text-xs">
    {t("未完成任务不会受到经验惩罚。", "There is no XP penalty for unfinished quests.")}
  </p>
</div>


        <div>
          <label
            htmlFor="difficulty"
            className="mb-2 block font-medium"
          >
            {t("任务难度", "Difficulty")}
          </label>

          <select
            id="difficulty"
            name="difficulty"
            defaultValue="easy"
            required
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
          <label htmlFor="primary" className="mb-2 block font-medium">
            {t("主要属性", "Primary Attribute")}
          </label>

          <select
            id="primary"
            name="primary"
            required
            defaultValue=""
            className={inputStyle}
          >
            <option value="" disabled>
              {t("选择主要属性", "Choose a primary attribute")}
            </option>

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
          <label htmlFor="secondary" className="mb-2 block font-medium">
            {t("次要属性（选填）", "Secondary Attribute (optional)")}
          </label>

          <select
            id="secondary"
            name="secondary"
            defaultValue=""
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
            {t("双属性任务：主要80%，次要20%。两项属性不能相同。", "For two attributes, 80% goes to primary and 20% to secondary. They must be different.")}
          </p>
        </div>

        <div>
          <label htmlFor="xp" className="mb-2 block font-medium">
            {t("基础经验奖励（选填）", "Base XP Reward (optional)")}
          </label>

          <input
            id="xp"
            name="xp"
            type="number"
            min={5}
            max={150}
            step={1}
            placeholder={t("留空则使用默认奖励", "Leave blank to use the default reward")}
            className={inputStyle}
          />

          <p className="mt-2 text-xs leading-relaxed">
            {t("默认奖励：简单10 XP、成长25 XP、史诗100 XP。自定义奖励必须符合所选难度的范围。", "Default rewards: Easy 10 XP, Growth 25 XP, Epic 100 XP. Custom rewards must fit the selected difficulty range.")}
          </p>
        </div>

        {params.error && (
          <p
            role="alert"
            className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
          >
            {t("无法创建任务。请检查任务名称、属性选择与经验奖励范围，或稍后重试。", "Unable to create the quest. Check its name, attributes, and XP range, or try again later.")}
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-xl bg-[#365B48] py-4 font-medium text-[#F4E8D1] hover:bg-[#527D49]"
        >
          {t("创建我的委托", "Create My Quest")}
        </button>

        <p className="text-center text-xs">
          {t("创建后将加入你的私人任务列表。", "Your quest will be added to your private list.")}
        </p>

      </form>

    </section>
  );
}

export default function CreateQuestPage({
  searchParams,
}: Props) {
  return (
    <main className="flex min-h-screen justify-center bg-[#202B40] px-5 py-12">

      <Suspense
        fallback={
          <p className="text-[#EAC477]">
            正在准备你的委托... Preparing your quest...
          </p>
        }
      >
        <CreateQuestContent
          searchParams={searchParams}
        />
      </Suspense>

    </main>
  );
}
