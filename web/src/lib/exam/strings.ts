"use client";

// Client access to the app-screen dictionary slice. A server page passes only
// getDict(locale).app into <StringsProvider>, so the other language never ships.
import { createContext, createElement, useContext, type ReactNode } from "react";
import type { appEn } from "@/i18n/dictionaries/app-en";
import type { Locale } from "@/i18n/config";

export type Strings = (typeof appEn)["app"];

const Ctx = createContext<{ t: Strings; locale: Locale } | null>(null);

export function StringsProvider({ t, locale, children }: { t: Strings; locale: Locale; children: ReactNode }) {
  return createElement(Ctx.Provider, { value: { t, locale } }, children);
}

export function useStrings(): Strings {
  const v = useContext(Ctx);
  if (!v) throw new Error("StringsProvider missing");
  return v.t;
}

export function useLocale(): Locale {
  return useContext(Ctx)?.locale ?? "en";
}
