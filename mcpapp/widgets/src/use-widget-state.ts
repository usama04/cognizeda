import { useState, useCallback } from "react";
import { useOpenAiGlobal } from "./use-openai-global";

/**
 * Hook to manage widget state that persists across turns
 * Combines ChatGPT's widgetState with local React state
 *
 * State is scoped per-widget instance per message.
 * It persists when users interact through inline responses or widget controls.
 * It resets when users send a new message from the main chat composer.
 *
 * Keep state under 4k tokens for best performance.
 */
export function useWidgetState<T extends Record<string, unknown>>(
  defaultState: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const windowState = useOpenAiGlobal("widgetState") as T | null;
  const [localState, setLocalState] = useState<T>(() => windowState ?? defaultState);

  const setState = useCallback((value: T | ((prev: T) => T)) => {
    setLocalState((prev) => {
      const newState = typeof value === "function" ? (value as (prev: T) => T)(prev) : value;

      // Sync to ChatGPT's state if available
      if (typeof window !== "undefined" && window.openai?.setWidgetState) {
        window.openai.setWidgetState(newState);
      }

      return newState;
    });
  }, []);

  return [localState, setState];
}

/**
 * Hook to call MCP tools from the widget
 * Useful for refreshing data or triggering actions
 */
export function useCallTool() {
  return useCallback(async (name: string, args: Record<string, unknown>) => {
    if (typeof window !== "undefined" && window.openai?.callTool) {
      return window.openai.callTool(name, args);
    }
    console.warn("callTool not available - not running in ChatGPT");
    return null;
  }, []);
}

/**
 * Hook to request fullscreen mode
 */
export function useRequestFullscreen() {
  return useCallback(() => {
    if (typeof window !== "undefined" && window.openai?.requestDisplayMode) {
      window.openai.requestDisplayMode({ mode: "fullscreen" });
    }
  }, []);
}

/**
 * Hook to request picture-in-picture mode
 */
export function useRequestPip() {
  return useCallback(() => {
    if (typeof window !== "undefined" && window.openai?.requestDisplayMode) {
      window.openai.requestDisplayMode({ mode: "pip" });
    }
  }, []);
}

/**
 * Hook to close the widget
 */
export function useCloseWidget() {
  return useCallback(() => {
    if (typeof window !== "undefined" && window.openai?.requestClose) {
      window.openai.requestClose();
    }
  }, []);
}
