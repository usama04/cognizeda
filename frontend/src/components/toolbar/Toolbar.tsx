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
  Tag,
  Square,
  Circle,
  Slash,
  Pin,
  CircleDot,
  Undo,
  Redo,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical
} from 'lucide-react';
import { useCanvasStore } from '../../stores/canvasStore';
import { CanvasMode, GridUnits } from '../../types/canvas';
import type { ToolConfig } from '../../types/canvas';
import { ToolButton } from './ToolButton';
import { cn } from '../../utils/cn';

interface ToolbarProps {
  onAddComponent: () => void;
  isSymbolEditor?: boolean;
}

const schematicTools: ToolConfig[] = [
  { id: 'select', name: 'Select', icon: <MousePointer size={18}/>, mode: CanvasMode.SELECT, cursor: 'default' },
  { id: 'pan', name: 'Pan', icon: <Move size={18}/>, mode: CanvasMode.PAN, cursor: 'grab' },
  { id: 'wire', name: 'Wire', icon: <Cable size={18}/>, mode: CanvasMode.WIRE, cursor: 'crosshair' },
  { id: 'text', name: 'Text', icon: <Type size={18}/>, mode: CanvasMode.TEXT, cursor: 'text' },
  { id: 'net_label', name: 'Net Label', icon: <Tag size={18}/>, mode: CanvasMode.NET_LABEL, cursor: 'text' },
  { id: 'measure', name: 'Measure', icon: <Ruler size={18}/>, mode: CanvasMode.MEASURE, cursor: 'crosshair' },
];

const symbolTools: ToolConfig[] = [
  { id: 'select', name: 'Select', icon: <MousePointer size={18}/>, mode: CanvasMode.SELECT, cursor: 'default' },
  { id: 'pan', name: 'Pan', icon: <Move size={18}/>, mode: CanvasMode.PAN, cursor: 'grab' },
  { id: 'pin', name: 'Add Pin', icon: <Pin size={18}/>, mode: CanvasMode.PIN, cursor: 'crosshair' },
  { id: 'rectangle', name: 'Rectangle', icon: <Square size={18}/>, mode: CanvasMode.RECTANGLE, cursor: 'crosshair' },
  { id: 'circle', name: 'Circle', icon: <Circle size={18}/>, mode: CanvasMode.CIRCLE, cursor: 'crosshair' },
  { id: 'polyline', name: 'Line', icon: <Slash size={18}/>, mode: CanvasMode.POLYLINE, cursor: 'crosshair' },
  { id: 'arc', name: 'Arc', icon: <CircleDot size={18}/>, mode: CanvasMode.ARC, cursor: 'crosshair' },
  { id: 'text', name: 'Text', icon: <Type size={18}/>, mode: CanvasMode.TEXT, cursor: 'text' },
];

const ToolbarGroup: React.FC<{children: React.ReactNode}> = ({ children }) => (
  <div className="flex items-center gap-1 p-1 bg-panel rounded-md border border-border-secondary">
    {children}
  </div>
);

export const Toolbar: React.FC<ToolbarProps> = ({ onAddComponent, isSymbolEditor = false }) => {
  const { mode, setMode, zoom, setZoom, gridConfig, updateGridConfig, toggleGridUnits, undo, redo, history, historyIndex, selectedObjects, updateObject } = useCanvasStore();

  const tools = isSymbolEditor ? symbolTools : schematicTools;

  const handleRotate = (angle: number) => {
    selectedObjects.forEach((objectId: string) => {
      const obj = useCanvasStore.getState().objects.find((o: any) => o.id === objectId);
      if (obj) {
        const currentRotation = obj.rotation || 0;
        const newRotation = (currentRotation + angle + 360) % 360;
        updateObject(objectId, { rotation: newRotation });
      }
    });
  };

  const handleMirror = (direction: 'horizontal' | 'vertical') => {
    selectedObjects.forEach((objectId: string) => {
      const obj = useCanvasStore.getState().objects.find((o: any) => o.id === objectId);
      if (obj) {
        const currentMirror = obj.mirror || 'not_mirrored';
        let newMirror: 'not_mirrored' | 'horizontal' | 'vertical';
        
        if (direction === 'horizontal') {
          newMirror = currentMirror === 'horizontal' ? 'not_mirrored' : 'horizontal';
        } else {
          newMirror = currentMirror === 'vertical' ? 'not_mirrored' : 'vertical';
        }
        
        updateObject(objectId, { mirror: newMirror });
      }
    });
  };

  return (
    <div className="bg-panel border-b border-border-primary">
      {/* First Row: Main Tools */}
      <div className="flex items-center gap-2 px-2 py-1">
        <ToolbarGroup>
          {tools.map((tool) => (
            <ToolButton
                key={tool.id}
              icon={tool.icon}
              label={tool.name}
              onClick={() => setMode(tool.mode)}
              isActive={mode === tool.mode}
            />
          ))}
        </ToolbarGroup>

        {!isSymbolEditor && (
          <ToolbarGroup>
            <ToolButton
              icon={<Plus size={18} />}
              label="Add Component"
              onClick={onAddComponent}
              className="bg-primary text-white hover:bg-primary/90"
            />
          </ToolbarGroup>
        )}

        <div className="flex-1" />

        <ToolbarGroup>
          <ToolButton icon={<Layers size={18}/>} label="Layers" onClick={() => {}} />
        </ToolbarGroup>
      </div>

      {/* Second Row: Controls */}
      <div className="flex items-center gap-2 px-2 py-1 border-t border-border-secondary">
        <ToolbarGroup>
          <ToolButton icon={<ZoomOut size={18}/>} label="Zoom Out" onClick={() => setZoom(zoom / 1.2)} />
          <div className="px-2 text-sm text-text-secondary w-16 text-center">{Math.round(zoom * 100)}%</div>
          <ToolButton icon={<ZoomIn size={18}/>} label="Zoom In" onClick={() => setZoom(zoom * 1.2)} />
        </ToolbarGroup>

        <ToolbarGroup>
          <ToolButton 
            icon={<Grid3X3 size={18}/>} 
            label={`Grid: ${gridConfig.visible ? 'On' : 'Off'}`}
            onClick={() => updateGridConfig({ visible: !gridConfig.visible })}
            isActive={gridConfig.visible}
          />
          <ToolButton 
            icon={<div className="w-[18px]" />}
            label={`Snap: ${gridConfig.snap ? 'On' : 'Off'}`}
            onClick={() => updateGridConfig({ snap: !gridConfig.snap })}
            isActive={gridConfig.snap}
          />
          <ToolButton 
            icon={<div className="w-[18px]" />}
            label={gridConfig.units === GridUnits.METRIC ? 'mm' : 'in'}
            onClick={toggleGridUnits}
          />
        </ToolbarGroup>

        <ToolbarGroup>
          <ToolButton icon={<Undo size={18}/>} label="Undo" onClick={undo} disabled={historyIndex === 0} />
          <ToolButton icon={<Redo size={18}/>} label="Redo" onClick={redo} disabled={historyIndex >= history.length - 1} />
        </ToolbarGroup>

        {/* Rotation and Mirror Controls - Available for both schematic and symbol editors */}
        <ToolbarGroup>
          <ToolButton 
            icon={<RotateCcw size={18}/>} 
            label="Rotate Left (Space)" 
            onClick={() => handleRotate(-90)} 
            disabled={selectedObjects.length === 0}
          />
          <ToolButton 
            icon={<RotateCw size={18}/>} 
            label="Rotate Right" 
            onClick={() => handleRotate(90)} 
            disabled={selectedObjects.length === 0} 
          />
          <ToolButton 
            icon={<FlipHorizontal size={18}/>} 
            label="Mirror Horizontal" 
            onClick={() => handleMirror('horizontal')} 
            disabled={selectedObjects.length === 0} 
          />
          <ToolButton 
            icon={<FlipVertical size={18}/>} 
            label="Mirror Vertical" 
            onClick={() => handleMirror('vertical')} 
            disabled={selectedObjects.length === 0} 
          />
        </ToolbarGroup>
      </div>
    </div>
  );
}; 