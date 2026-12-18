"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getLanguage, LANGUAGE_COOKIE, type Language } from "@/lib/i18n";

export function usePublicLanguage() {
  const subscribe = useCallback((callback: () => void) => {
    window.addEventListener("eg-language-change", callback);
    return () => window.removeEventListener("eg-language-change", callback);
  }, []);
  const getSnapshot = useCallback((): Language => {
    const cookie = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${LANGUAGE_COOKIE}=`));
    return cookie ? getLanguage(decodeURIComponent(cookie.split("=")[1] ?? "")) : "zh";
  }, []);
  const language = useSyncExternalStore(subscribe, getSnapshot, (): Language => "zh");

  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
  }, [language]);

  const updateLanguage = useCallback((next: Language) => {
    document.cookie = `${LANGUAGE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = next === "en" ? "en" : "zh-CN";
    window.dispatchEvent(new Event("eg-language-change"));
  }, []);

  return [language, updateLanguage] as const;
}
