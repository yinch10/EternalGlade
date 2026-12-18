import { cookies } from "next/headers";
import { getLanguage, LANGUAGE_COOKIE } from "@/lib/i18n";

export async function getCookieLanguage() {
  const cookieStore = await cookies();
  return getLanguage(cookieStore.get(LANGUAGE_COOKIE)?.value);
}
