import type { KonvaEventObject } from 'konva/lib/Node';

// Canvas modes
export enum CanvasMode {
  SELECT = 'select',
  PAN = 'pan',
  WIRE = 'wire',
  COMPONENT = 'component',
  TEXT = 'text',
  MEASURE = 'measure',
}

// Point type for coordinates
export interface Point {
  x: number;
  y: number;
}

// Grid configuration
export interface GridConfig {
  size: number;
  majorSize: number;
  visible: boolean;
  snap: boolean;
  color: string;
  majorColor: string;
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
  type: string;
  layerId: string;
  position: Point;
  rotation: number;
  selected: boolean;
  locked: boolean;
  visible: boolean;
}

// Wire/connection object
export interface WireObject extends CanvasObject {
  type: 'wire';
  points: Point[];
  width: number;
  color: string;
  net?: string;
}

// Component instance on canvas
export interface ComponentInstance extends CanvasObject {
  type: 'component';
  componentId: string;
  reference: string;
  value: string;
  footprint?: string;
  pins: PinConnection[];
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
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
}

// Junction/node object
export interface JunctionObject extends CanvasObject {
  type: 'junction';
  radius: number;
  color: string;
  net?: string;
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
  icon: string;
  mode: CanvasMode;
  cursor: string;
  hotkey?: string;
} 