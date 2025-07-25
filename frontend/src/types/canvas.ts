import type { KonvaEventObject } from 'konva/lib/Node';

// Canvas modes
export enum CanvasMode {
  SELECT = 'select',
  PAN = 'pan',
  WIRE = 'wire',
  COMPONENT = 'component',
  TEXT = 'text',
  MEASURE = 'measure',
  NET_LABEL = 'net_label',
  // Symbol editor modes
  RECTANGLE = 'rectangle',
  CIRCLE = 'circle',
  ARC = 'arc',
  POLYLINE = 'polyline',
  PIN = 'pin',
}

// Point type for coordinates
export interface Point {
  x: number;
  y: number;
}

// Grid units
export enum GridUnits {
  METRIC = 'metric',
  IMPERIAL = 'imperial',
}

// Grid configuration
export interface GridConfig {
  size: number;
  majorSize: number;
  visible: boolean;
  snap: boolean;
  color: string;
  majorColor: string;
  units: GridUnits;
}

// Layer configuration
export interface LayerConfig {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  color: string;
  opacity: number;
  order: number;
}

// Canvas state
export interface CanvasState {
  mode: CanvasMode;
  zoom: number;
  offset: Point;
  gridConfig: GridConfig;
  layers: LayerConfig[];
  activeLayerId: string;
  selectedObjects: string[];
  hoveredObject: string | null;
}

// Canvas object base type
export interface CanvasObject {
  id: string;
  type: 'component' | 'wire' | 'text' | 'rectangle' | 'circle' | 'net_label' | 'pin' | 'polyline';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  componentId?: string; // Corrected from component_id
  
  // Component specific
  name?: string;
  properties?: any;
  // Additional properties for different object types
  text?: string;
  fontSize?: number;
  reference?: string;
  value?: string;
  netName?: string;
  // Wire-specific properties
  points?: Point[];
  width?: number;
  height?: number;
  color?: string;
  net?: string;
  // Component-specific properties
  componentData?: any; // Store the full component data for rendering
  footprint?: string;
  datasheet?: string;
  mirror?: 'not_mirrored' | 'horizontal' | 'vertical';
  showPinNames?: boolean;
  showPinNumbers?: boolean;
  pins?: PinConnection[];
  // Text-specific properties
  fontFamily?: string;
  // Junction-specific properties
  radius?: number;
}

// Pin connection info
export interface PinConnection {
  pinNumber: string;
  net?: string;
  position: Point;
}

// Text/label object
export interface TextObject extends CanvasObject {
  type: 'text';
}

// Junction/node object
export interface JunctionObject extends CanvasObject {
  type: 'junction';
}

// Canvas event handlers
export interface CanvasEventHandlers {
  onMouseDown?: (event: KonvaEventObject<MouseEvent>) => void;
  onMouseMove?: (event: KonvaEventObject<MouseEvent>) => void;
  onMouseUp?: (event: KonvaEventObject<MouseEvent>) => void;
  onWheel?: (event: KonvaEventObject<WheelEvent>) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  onKeyUp?: (event: KeyboardEvent) => void;
}

// Tool configuration
export interface ToolConfig {
  id: string;
  name: string;
  icon: React.ReactNode;
  mode: CanvasMode;
  cursor: string;
  hotkey?: string;
} 