"use client";

import { createContext, useContext, type ReactNode } from "react";
import { TEXT_DEFAULTS, type SiteText } from "@/lib/text-defaults";

const Ctx = createContext<SiteText>(TEXT_DEFAULTS);

/** The site text for client components that cannot receive it as a prop, such
    as the error boundary (it renders inside the root layout, so it can read it). */
export function TextProvider({ text, children }: { text: SiteText; children: ReactNode }) {
  return <Ctx.Provider value={text}>{children}</Ctx.Provider>;
}

export const useText = () => useContext(Ctx);
