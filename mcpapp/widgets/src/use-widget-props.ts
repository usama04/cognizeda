import { useOpenAiGlobal } from "./use-openai-global";

/**
 * Get data passed from MCP server via toolOutput
 * Returns defaultState if no data available
 */
export function useWidgetProps<T extends Record<string, unknown>>(
  defaultState: T
): T {
  const toolOutput = useOpenAiGlobal("toolOutput") as T | null;
  return toolOutput ?? defaultState;
}

/**
 * Get input arguments passed to the tool
 */
export function useToolInput<T extends Record<string, unknown>>(
  defaultState: T
): T {
  const toolInput = useOpenAiGlobal("toolInput") as T | null;
  return toolInput ?? defaultState;
}

/**
 * Get metadata from tool response (widget-only, hidden from model)
 */
export function useToolMetadata<T extends Record<string, unknown>>(
  defaultState: T
): T {
  const metadata = useOpenAiGlobal("toolResponseMetadata") as T | null;
  return metadata ?? defaultState;
}
