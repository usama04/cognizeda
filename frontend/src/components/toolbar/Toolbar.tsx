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
  Plus
} from 'lucide-react';
import { useCanvasStore } from '../../stores/canvasStore';
import { CanvasMode } from '../../types/canvas';
import type { ToolConfig } from '../../types/canvas';

interface ToolbarProps {
  onOpenComponentLibrary?: () => void;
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
};

export const Toolbar: React.FC<ToolbarProps> = ({ onOpenComponentLibrary }) => {
  const { mode, setMode, zoom, setZoom, gridConfig, updateGridConfig } = useCanvasStore();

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
          return (
            <button
              key={tool.id}
              onClick={() => setMode(tool.mode)}
              className={`p-2 rounded transition-colors ${
                mode === tool.mode
                  ? 'bg-eda-primary text-white'
                  : 'hover:bg-gray-100 text-gray-700'
              }`}
              title={`${tool.name} (${tool.hotkey})`}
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
      <div className="flex items-center space-x-1">
        <button
          onClick={toggleGrid}
          className={`p-2 rounded transition-colors ${
            gridConfig.visible
              ? 'bg-gray-200 text-gray-900'
              : 'hover:bg-gray-100 text-gray-700'
          }`}
          title="Toggle Grid"
        >
          <Grid3X3 size={20} />
        </button>
        <button
          onClick={toggleSnap}
          className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
            gridConfig.snap
              ? 'bg-gray-200 text-gray-900'
              : 'hover:bg-gray-100 text-gray-700'
          }`}
          title="Toggle Snap to Grid"
        >
          Snap
        </button>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Add Component button */}
      <div className="flex items-center space-x-2 pr-2 mr-2 border-r border-gray-200">
        <button
          onClick={onOpenComponentLibrary}
          className="flex items-center px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
          title="Add Component (A)"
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