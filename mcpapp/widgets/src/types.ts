/**
 * Type definitions for OpenAI ChatGPT Widget API
 * These match what ChatGPT injects as window.openai
 */

export type Theme = "light" | "dark";
export type DisplayMode = "inline" | "fullscreen" | "pip";

export interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface UserAgent {
  device: {
    type: "mobile" | "tablet" | "desktop";
  };
}

export interface OpenAiGlobals {
  theme: Theme;
  displayMode: DisplayMode;
  maxHeight: number;
  safeArea: SafeArea;
  locale: string;
  userAgent: UserAgent;
  toolOutput: Record<string, unknown> | null;
  toolInput: Record<string, unknown>;
  toolResponseMetadata: Record<string, unknown> | null;
  widgetState: Record<string, unknown> | null;
}

export interface OpenAiMethods {
  setWidgetState: (state: Record<string, unknown>) => void;
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  sendFollowUpMessage: (options: { prompt: string }) => void;
  requestDisplayMode: (options: { mode: DisplayMode }) => void;
  requestClose: () => void;
  openExternal: (options: { href: string }) => void;
  notifyIntrinsicHeight: (height: number) => void;
}

declare global {
  interface Window {
    openai?: OpenAiGlobals & OpenAiMethods;
  }
}

// ============================================================================
// Canvas Types (aligned with frontend/src/types/canvas.ts)
// ============================================================================

export interface Point {
  x: number;
  y: number;
}

export enum GridUnits {
  METRIC = 'metric',
  IMPERIAL = 'imperial',
}

export interface GridConfig {
  size: number;
  majorSize: number;
  visible: boolean;
  snap: boolean;
  color: string;
  majorColor: string;
  units: GridUnits;
}

export interface CanvasObject {
  id: string;
  type: 'component' | 'wire' | 'text' | 'rectangle' | 'circle' | 'net_label' | 'pin' | 'polyline';
  x: number;
  y: number;
  width?: number;
  height?: number;
  rotation?: number;
  componentId?: string;
  name?: string;
  properties?: Record<string, unknown>;
  text?: string;
  fontSize?: number;
  reference?: string;
  value?: string;
  netName?: string;
  points?: Point[];
  color?: string;
  net?: string;
  componentData?: Record<string, unknown>;
  footprint?: string;
  datasheet?: string;
  mirror?: 'not_mirrored' | 'horizontal' | 'vertical';
  showPinNames?: boolean;
  showPinNumbers?: boolean;
  pins?: PinConnection[];
  fontFamily?: string;
  radius?: number;
}

export interface PinConnection {
  pinNumber: string;
  net?: string;
  position: Point;
}

// ============================================================================
// API Types (aligned with frontend/src/types/api.ts)
// ============================================================================

export interface ProjectResponse {
  id: string;
  name: string;
  description: string | null;
  project_type: string;
  status: string;
  version: number;
  created_at: string;
  updated_at: string;
  project_metadata: Record<string, unknown> | null;
  s3_project_folder: string | null;
}

export interface SchematicResponse {
  id: string;
  name: string;
  description: string | null;
  project_id: string;
  s3_file_path: string | null;
  sheet_number: number;
  parent_sheet_id: string | null;
  version: number;
  page_size: string;
  orientation: string;
  created_at: string;
  updated_at: string;
  cached_data: Record<string, unknown> | null;
}

export interface ComponentResponse {
  id: string;
  name: string;
  description: string | null;
  reference_prefix: string;
  symbol_name: string;
  symbol_data: string | Record<string, unknown>;
  footprint_name: string | null;
  footprint_data: Record<string, unknown> | null;
  library_name: string;
  properties: Record<string, unknown> | null;
  datasheet_url: string | null;
  manufacturer: string | null;
  manufacturer_part_number: string | null;
  tags: string[] | null;
  component_type: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// Widget-specific Types
// ============================================================================

/**
 * Props passed to schematic-viewer widget via toolOutput
 */
export interface SchematicViewerProps {
  schematic: SchematicResponse;
  project?: ProjectResponse;
  objects: CanvasObject[];
  gridConfig?: GridConfig;
}

/**
 * Props passed to component-search widget via toolOutput
 */
export interface ComponentSearchProps {
  components: ComponentResponse[];
  query?: string;
  library_name?: string;
  component_type?: string;
  total_count: number;
}
