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
  Tag
} from 'lucide-react';
import { useCanvasStore } from '../../stores/canvasStore';
import { CanvasMode, GridUnits } from '../../types/canvas';
import type { ToolConfig } from '../../types/canvas';

interface ToolbarProps {
  onOpenComponentLibrary?: () => void;
  hasActiveSchematic?: boolean;
}

const tools: ToolConfig[] = [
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

const iconComponents = {
  MousePointer,
  Move,
  Cable,
  Cpu,
  Type,
  Ruler,
  Tag,
};

export const Toolbar: React.FC<ToolbarProps> = ({ onOpenComponentLibrary, hasActiveSchematic = false }) => {
  const { mode, setMode, zoom, setZoom, gridConfig, updateGridConfig, toggleGridUnits } = useCanvasStore();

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
          // Disable drawing tools when no schematic is active
          const isDrawingTool = ['wire', 'component', 'text', 'measure', 'net_label'].includes(tool.id);
          const isDisabled = isDrawingTool && !hasActiveSchematic;
          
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
              title={isDisabled ? `${tool.name} - Create or open a schematic first` : `${tool.name} (${tool.hotkey})`}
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
          onClick={hasActiveSchematic ? toggleGrid : undefined}
          disabled={!hasActiveSchematic}
          className={`p-2 rounded transition-colors ${
            !hasActiveSchematic
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : gridConfig.visible
              ? 'bg-blue-500 text-white shadow-sm'
              : 'hover:bg-gray-100 text-gray-700 border border-gray-300'
          }`}
          title={hasActiveSchematic ? `Grid: ${gridConfig.visible ? 'ON' : 'OFF'} - Click to toggle` : "Create or open a schematic to use grid"}
        >
          <Grid3X3 size={20} />
        </button>
        <button
          onClick={hasActiveSchematic ? toggleSnap : undefined}
          disabled={!hasActiveSchematic}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
            !hasActiveSchematic
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : gridConfig.snap
              ? 'bg-green-500 text-white shadow-sm'
              : 'hover:bg-gray-100 text-gray-700 border border-gray-300'
          }`}
          title={hasActiveSchematic ? `Snap: ${gridConfig.snap ? 'ON' : 'OFF'} - Click to toggle` : "Create or open a schematic to use snap"}
        >
          Snap
        </button>
        <button
          onClick={hasActiveSchematic ? toggleGridUnits : undefined}
          disabled={!hasActiveSchematic}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
            !hasActiveSchematic
              ? 'opacity-50 cursor-not-allowed text-gray-400'
              : 'hover:bg-gray-100 text-gray-700 border border-gray-300'
          }`}
          title={hasActiveSchematic ? `Units: ${gridConfig.units.toUpperCase()} - Click to toggle` : "Create or open a schematic to change units"}
        >
          {gridConfig.units === GridUnits.METRIC ? 'mm' : 'in'}
        </button>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Add Component button */}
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