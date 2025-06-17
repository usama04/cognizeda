import React from 'react';
import {
  MousePointer,
  Square,
  Circle,
  Type,
  Move,
  Grid3x3,
  Pin,
  Minus,
} from 'lucide-react';

interface Tool {
  id: string;
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
}

interface SymbolToolbarProps {
  mode: string;
  onModeChange: (mode: string) => void;
  gridEnabled: boolean;
  onToggleGrid: () => void;
}

export const SymbolToolbar: React.FC<SymbolToolbarProps> = ({
  mode,
  onModeChange,
  gridEnabled,
  onToggleGrid,
}) => {
  const tools: Tool[] = [
    { id: 'select', icon: <MousePointer className="h-4 w-4" />, label: 'Select', shortcut: 'V' },
    { id: 'pin', icon: <Pin className="h-4 w-4" />, label: 'Pin', shortcut: 'P' },
    { id: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle', shortcut: 'R' },
    { id: 'circle', icon: <Circle className="h-4 w-4" />, label: 'Circle', shortcut: 'C' },
    { id: 'polyline', icon: <Minus className="h-4 w-4" />, label: 'Line', shortcut: 'L' },
    { id: 'text', icon: <Type className="h-4 w-4" />, label: 'Text', shortcut: 'T' },
    { id: 'pan', icon: <Move className="h-4 w-4" />, label: 'Pan', shortcut: 'H' },
  ];

  return (
    <div className="w-16 bg-gray-800 border-r border-gray-700 flex flex-col">
      <div className="flex-1 py-2 space-y-1">
        {tools.map((tool) => (
          <button
            key={tool.id}
            onClick={() => onModeChange(tool.id)}
            className={`w-full p-3 flex flex-col items-center justify-center hover:bg-gray-700 transition-colors ${
              mode === tool.id ? 'bg-gray-700 text-blue-400' : 'text-gray-400'
            }`}
            title={`${tool.label}${tool.shortcut ? ` (${tool.shortcut})` : ''}`}
          >
            {tool.icon}
            <span className="text-xs mt-1">{tool.label}</span>
          </button>
        ))}
      </div>
      
      <div className="border-t border-gray-700 p-2">
        <button
          onClick={onToggleGrid}
          className={`w-full p-3 flex flex-col items-center justify-center hover:bg-gray-700 transition-colors ${
            gridEnabled ? 'bg-gray-700 text-blue-400' : 'text-gray-400'
          }`}
          title="Toggle Grid (G)"
        >
          <Grid3x3 className="h-4 w-4" />
          <span className="text-xs mt-1">Grid</span>
        </button>
      </div>
    </div>
  );
};
