import { useSyncExternalStore } from "react";
import type { OpenAiGlobals } from "./types";

/**
 * Hook to access ChatGPT's widget API globals
 * Returns null if not running in ChatGPT (for local dev)
 */
export function useOpenAiGlobal<K extends keyof OpenAiGlobals>(
  key: K
): OpenAiGlobals[K] | null {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined") return () => {};

      const handleChange = () => onChange();
      window.addEventListener("openai:set_globals", handleChange);
      return () => window.removeEventListener("openai:set_globals", handleChange);
    },
    () => window.openai?.[key] ?? null,
    () => null
  );
}

/**
 * Hook to check if we're running inside ChatGPT
 */
export function useIsInChatGPT(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined") return () => {};
      const handleChange = () => onChange();
      window.addEventListener("openai:set_globals", handleChange);
      return () => window.removeEventListener("openai:set_globals", handleChange);
    },
    () => typeof window !== "undefined" && !!window.openai,
    () => false
  );
}

/**
 * Hook to get the current theme
 */
export function useTheme() {
  const theme = useOpenAiGlobal("theme");
  return theme ?? "dark"; // Default to dark for EDA tools
}

/**
 * Hook to get display mode
 */
export function useDisplayMode() {
  const displayMode = useOpenAiGlobal("displayMode");
  return displayMode ?? "inline";
}

/**
 * Hook to get max height available for widget
 */
export function useMaxHeight() {
  const maxHeight = useOpenAiGlobal("maxHeight");
  return maxHeight ?? 600;
}
