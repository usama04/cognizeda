import React from 'react';
import { 
  MousePointer, 
  Move, 
  Cable, 
  Cpu, 
  Type, 
  Ruler,
  ZoomIn,
  ZoomOut,
  Grid3X3,
  Layers,
  Plus,
  ToggleLeft,
  ToggleRight,
  Tag,
  Square,
  Circle,
  Slash,
  Minus,
  Pin,
  GitBranch,
  CircleDot,
  Undo,
  Redo,
  RotateCw,
  RotateCcw
} from 'lucide-react';
import { useCanvasStore } from '../../stores/canvasStore';
import { CanvasMode, GridUnits } from '../../types/canvas';
import type { ToolConfig } from '../../types/canvas';

interface ToolbarProps {
  onOpenComponentLibrary?: () => void;
  hasActiveSchematic?: boolean;
  isSymbolEditor?: boolean;
  hasActiveSymbol?: boolean;
}

const schematicTools: ToolConfig[] = [
  {
    id: 'select',
    name: 'Select',
    icon: 'MousePointer',
    mode: CanvasMode.SELECT,
    cursor: 'default',
    hotkey: 'V',
  },
  {
    id: 'pan',
    name: 'Pan',
    icon: 'Move',
    mode: CanvasMode.PAN,
    cursor: 'grab',
    hotkey: 'H',
  },
  {
    id: 'wire',
    name: 'Wire',
    icon: 'Cable',
    mode: CanvasMode.WIRE,
    cursor: 'crosshair',
    hotkey: 'W',
  },
  {
    id: 'component',
    name: 'Component',
    icon: 'Cpu',
    mode: CanvasMode.COMPONENT,
    cursor: 'copy',
    hotkey: 'C',
  },
  {
    id: 'text',
    name: 'Text',
    icon: 'Type',
    mode: CanvasMode.TEXT,
    cursor: 'text',
    hotkey: 'T',
  },
  {
    id: 'net_label',
    name: 'Net Label',
    icon: 'Tag',
    mode: CanvasMode.NET_LABEL,
    cursor: 'text',
    hotkey: 'L',
  },
  {
    id: 'measure',
    name: 'Measure',
    icon: 'Ruler',
    mode: CanvasMode.MEASURE,
    cursor: 'crosshair',
    hotkey: 'M',
  },
];

const symbolTools: ToolConfig[] = [
  {
    id: 'select',
    name: 'Select',
    icon: 'MousePointer',
    mode: CanvasMode.SELECT,
    cursor: 'default',
    hotkey: 'V',
  },
  {
    id: 'pan',
    name: 'Pan',
    icon: 'Move',
    mode: CanvasMode.PAN,
    cursor: 'grab',
    hotkey: 'H',
  },
  {
    id: 'pin',
    name: 'Add Pin',
    icon: 'Pin',
    mode: CanvasMode.PIN,
    cursor: 'crosshair',
    hotkey: 'P',
  },
  {
    id: 'text',
    name: 'Add Text',
    icon: 'Type',
    mode: CanvasMode.TEXT,
    cursor: 'text',
    hotkey: 'T',
  },
  {
    id: 'rectangle',
    name: 'Add Rectangle',
    icon: 'Square',
    mode: CanvasMode.RECTANGLE,
    cursor: 'crosshair',
    hotkey: 'R',
  },
  {
    id: 'circle',
    name: 'Add Circle',
    icon: 'Circle',
    mode: CanvasMode.CIRCLE,
    cursor: 'crosshair',
    hotkey: 'C',
  },
  {
    id: 'polyline',
    name: 'Add Lines',
    icon: 'Slash',
    mode: CanvasMode.POLYLINE,
    cursor: 'crosshair',
    hotkey: 'L',
  },
  {
    id: 'arc',
    name: 'Add Arc',
    icon: 'CircleDot',
    mode: CanvasMode.ARC,
    cursor: 'crosshair',
    hotkey: 'A',
  },
];

const iconComponents = {
  MousePointer,
  Move,
  Cable,
  Cpu,
  Type,
  Ruler,
  Tag,
  Square,
  Circle,
  Slash,
  Minus,
  Pin,
  GitBranch,
  CircleDot,
};

export const Toolbar: React.FC<ToolbarProps> = ({ onOpenComponentLibrary, hasActiveSchematic = false, isSymbolEditor = false, hasActiveSymbol = false }) => {
  const { mode, setMode, zoom, setZoom, gridConfig, updateGridConfig, toggleGridUnits, undo, redo, history, historyIndex, selectedObjects } = useCanvasStore();

  // Use different tools based on editor mode
  const tools = isSymbolEditor ? symbolTools : schematicTools;

  const handleZoomIn = () => {
    setZoom(zoom * 1.2);
  };

  const handleZoomOut = () => {
    setZoom(zoom / 1.2);
  };

  const handleZoomReset = () => {
    setZoom(1);
  };

  const toggleGrid = () => {
    updateGridConfig({ visible: !gridConfig.visible });
  };

  const toggleSnap = () => {
    updateGridConfig({ snap: !gridConfig.snap });
  };

  return (
    <div className="eda-toolbar">
      {/* Tool selection */}
      <div className="flex items-center space-x-1 pr-2 mr-2 border-r border-gray-200">
        {tools.map((tool) => {
          const IconComponent = iconComponents[tool.icon as keyof typeof iconComponents];
          // Disable drawing tools when no schematic/symbol is active
          const isDrawingTool = isSymbolEditor 
            ? ['pin', 'text', 'rectangle', 'circle', 'arc', 'polyline'].includes(tool.id)
            : ['wire', 'component', 'text', 'measure', 'net_label'].includes(tool.id);
          const isDisabled = isSymbolEditor 
            ? (isDrawingTool && !hasActiveSymbol)
            : (isDrawingTool && !hasActiveSchematic);
          
          return (
            <button
              key={tool.id}
              onClick={isDisabled ? undefined : () => setMode(tool.mode)}
              disabled={isDisabled}
              className={`p-2 rounded transition-colors ${
                isDisabled
                  ? 'opacity-50 cursor-not-allowed text-gray-400'
                  : mode === tool.mode
                  ? 'bg-eda-primary text-white'
                  : 'hover:bg-gray-100 text-gray-700'
              }`}
              title={isDisabled ? `${tool.name} - Create or open a ${isSymbolEditor ? 'symbol' : 'schematic'} first` : `${tool.name} (${tool.hotkey})`}
            >
              <IconComponent size={20} />
            </button>
          );
        })}
      </div>

      {/* Zoom controls */}
      <div className="flex items-center space-x-1 pr-2 mr-2 border-r border-gray-200">
        <button
          onClick={handleZoomOut}
          className="p-2 rounded hover:bg-gray-100 text-gray-700 transition-colors"
          title="Zoom Out"
        >
          <ZoomOut size={20} />
        </button>
        <button
          onClick={handleZoomReset}
          className="px-3 py-1 rounded hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors min-w-[60px]"
          title="Reset Zoom"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={handleZoomIn}
          className="p-2 rounded hover:bg-gray-100 text-gray-700 transition-colors"
          title="Zoom In"
        >
          <ZoomIn size={20} />
        </button>
      </div>

      {/* Grid controls */}
      <div className="flex items-center space-x-1 pr-2 mr-2 border-r border-gray-200">
        <button
          onClick={(hasActiveSchematic || hasActiveSymbol) ? toggleGrid : undefined}
          disabled={!hasActiveSchematic && !hasActiveSymbol}
          className={`p-2 rounded transition-colors ${
            !hasActiveSchematic
              && !hasActiveSymbol
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : gridConfig.visible
              ? 'bg-blue-500 text-white shadow-sm'
              : 'hover:bg-gray-100 text-gray-700 border border-gray-300'
          }`}
          title={(hasActiveSchematic || hasActiveSymbol) ? `Grid: ${gridConfig.visible ? 'ON' : 'OFF'} - Click to toggle` : `Create or open a ${isSymbolEditor ? 'symbol' : 'schematic'} to use grid`}
        >
          <Grid3X3 size={20} />
        </button>
        <button
          onClick={(hasActiveSchematic || hasActiveSymbol) ? toggleSnap : undefined}
          disabled={!hasActiveSchematic && !hasActiveSymbol}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
            !hasActiveSchematic && !hasActiveSymbol
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : gridConfig.snap
              ? 'bg-green-500 text-white shadow-sm'
              : 'hover:bg-gray-100 text-gray-700 border border-gray-300'
          }`}
          title={(hasActiveSchematic || hasActiveSymbol) ? `Snap: ${gridConfig.snap ? 'ON' : 'OFF'} - Click to toggle` : `Create or open a ${isSymbolEditor ? 'symbol' : 'schematic'} to use snap`}
        >
          Snap
        </button>
        <button
          onClick={(hasActiveSchematic || hasActiveSymbol) ? toggleGridUnits : undefined}
          disabled={!hasActiveSchematic && !hasActiveSymbol}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
            !hasActiveSchematic && !hasActiveSymbol
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : 'hover:bg-gray-100 text-gray-700 border border-gray-300'
          }`}
          title={(hasActiveSchematic || hasActiveSymbol) ? `Units: ${gridConfig.units.toUpperCase()} - Click to toggle` : `Create or open a ${isSymbolEditor ? 'symbol' : 'schematic'} to change units`}
        >
          {gridConfig.units === GridUnits.METRIC ? 'mm' : 'in'}
        </button>
      </div>

      {/* Undo/Redo controls */}
      <div className="flex items-center space-x-1 pr-2 mr-2 border-r border-gray-200">
        <button
          onClick={undo}
          disabled={historyIndex === 0}
          className={`p-2 rounded transition-colors ${
            historyIndex === 0
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : 'hover:bg-gray-100 text-gray-700'
          }`}
          title={historyIndex === 0 ? 'Nothing to undo' : 'Undo (Ctrl+Z)'}
        >
          <Undo size={20} />
        </button>
        <button
          onClick={redo}
          disabled={historyIndex >= history.length - 1}
          className={`p-2 rounded transition-colors ${
            historyIndex >= history.length - 1
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : 'hover:bg-gray-100 text-gray-700'
          }`}
          title={historyIndex >= history.length - 1 ? 'Nothing to redo' : 'Redo (Ctrl+Y)'}
        >
          <Redo size={20} />
        </button>
      </div>

      {/* Rotation controls - only show in symbol editor */}
      {isSymbolEditor && (
        <div className="flex items-center space-x-1 pr-2 mr-2 border-r border-gray-200">
          <button
            onClick={() => {
              const { selectedObjects, objects, updateObject } = useCanvasStore.getState();
              if (selectedObjects.length > 0) {
                selectedObjects.forEach(objectId => {
                  const obj = objects.find(o => o.id === objectId);
                  if (obj) {
                    const currentRotation = obj.rotation || 0;
                    const newRotation = (currentRotation + 90) % 360;
                    updateObject(objectId, { rotation: newRotation });
                  }
                });
              }
            }}
            disabled={!hasActiveSymbol || selectedObjects.length === 0}
            className={`p-2 rounded transition-colors ${
              !hasActiveSymbol || selectedObjects.length === 0
                ? 'opacity-50 cursor-not-allowed text-gray-400'
                : 'hover:bg-gray-100 text-gray-700'
            }`}
            title={selectedObjects.length === 0 ? 'Select object to rotate' : 'Rotate 90° clockwise (Space)'}
          >
            <RotateCw size={20} />
          </button>
          <button
            onClick={() => {
              const { selectedObjects, objects, updateObject } = useCanvasStore.getState();
              if (selectedObjects.length > 0) {
                selectedObjects.forEach(objectId => {
                  const obj = objects.find(o => o.id === objectId);
                  if (obj) {
                    const currentRotation = obj.rotation || 0;
                    const newRotation = (currentRotation - 90 + 360) % 360;
                    updateObject(objectId, { rotation: newRotation });
                  }
                });
              }
            }}
            disabled={!hasActiveSymbol || selectedObjects.length === 0}
            className={`p-2 rounded transition-colors ${
              !hasActiveSymbol || selectedObjects.length === 0
                ? 'opacity-50 cursor-not-allowed text-gray-400'
                : 'hover:bg-gray-100 text-gray-700'
            }`}
            title={selectedObjects.length === 0 ? 'Select object to rotate' : 'Rotate 90° counter-clockwise'}
          >
            <RotateCcw size={20} />
          </button>
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Add Component button - only show in schematic editor */}
      {!isSymbolEditor && (
        <div className="flex items-center space-x-2 pr-2 mr-2 border-r border-gray-200">
          <button
            onClick={hasActiveSchematic ? onOpenComponentLibrary : undefined}
            disabled={!hasActiveSchematic}
            className={`flex items-center px-3 py-2 rounded-md transition-colors text-sm font-medium ${
              hasActiveSchematic
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
            title={hasActiveSchematic ? "Add Component (A)" : "Create or open a schematic to add components"}
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Component
          </button>
        </div>
      )}

      {/* Layers button */}
      <button
        className="p-2 rounded hover:bg-gray-100 text-gray-700 transition-colors"
        title="Layers"
      >
        <Layers size={20} />
      </button>
    </div>
  );
}; 