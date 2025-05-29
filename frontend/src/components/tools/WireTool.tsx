import React, { useState, useCallback } from 'react';
import { Line, Circle } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import { type CanvasObject, type Point } from '../../types/canvas';
import Konva from 'konva';

interface WireToolProps {
  isActive: boolean;
  onWireComplete?: (points: Point[]) => void;
}

export const useWireTool = ({ isActive, onWireComplete }: WireToolProps) => {
  const [currentWire, setCurrentWire] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const { gridConfig, addObject } = useCanvasStore();

  // Snap point to grid if enabled
  const snapToGrid = useCallback((point: Point): Point => {
    if (!gridConfig.snap) return point;
    
    const gridSize = gridConfig.size;
    return {
      x: Math.round(point.x / gridSize) * gridSize,
      y: Math.round(point.y / gridSize) * gridSize,
    };
  }, [gridConfig]);

  // Complete wire drawing - moved before handleStageClick to fix dependency issue
  const completeWire = useCallback((points: Point[]) => {
    if (points.length >= 2) {
      // Create wire object
      const wireObject: CanvasObject = {
        id: `wire_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: 'wire',
        layerId: 'default',
        x: points[0].x,
        y: points[0].y,
        selected: false,
        locked: false,
        visible: true,
        // Store wire-specific data in a way that's compatible with CanvasObject
        netName: '',
      };
      
      addObject(wireObject);
      onWireComplete?.(points);
    }
    
    // Reset state
    setCurrentWire([]);
    setIsDrawing(false);
  }, [addObject, onWireComplete]);

  // Start wire drawing
  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    const snappedPoint = snapToGrid(pointerPosition);
    
    if (!isDrawing) {
      // Start new wire
      setCurrentWire([snappedPoint]);
      setIsDrawing(true);
    } else {
      // Add point to current wire
      const newWire = [...currentWire, snappedPoint];
      setCurrentWire(newWire);
      
      // Check if we should complete the wire (double-click or Escape)
      // For now, we'll complete on each click for simplicity
      if (newWire.length >= 2) {
        completeWire(newWire);
      }
    }
  }, [isActive, isDrawing, currentWire, snapToGrid, completeWire]);

  // Handle mouse move for preview
  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive || !isDrawing) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    const snappedPoint = snapToGrid(pointerPosition);
    
    // Update current wire with preview point for real-time feedback
    if (currentWire.length > 0) {
      // This creates a preview of the wire being drawn
      setCurrentWire(prev => [...prev.slice(0, -1), snappedPoint]);
    }
  }, [isActive, isDrawing, currentWire.length, snapToGrid]);

  // Handle key events
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    if (e.key === 'Escape') {
      // Cancel current wire
      setCurrentWire([]);
      setIsDrawing(false);
    } else if (e.key === 'Enter' && currentWire.length >= 2) {
      // Complete current wire
      completeWire(currentWire);
    }
  }, [isActive, currentWire, completeWire]);

  // Set up event listeners
  React.useEffect(() => {
    if (isActive) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isActive, handleKeyDown]);

  // Render wire preview
  const renderWirePreview = () => {
    if (!isActive || currentWire.length === 0) return null;
    
    return (
      <>
        {/* Wire line preview */}
        {currentWire.length > 1 && (
          <Line
            points={currentWire.flatMap(p => [p.x, p.y])}
            stroke="#3b82f6"
            strokeWidth={2}
            dash={[5, 5]}
            opacity={0.7}
          />
        )}
        
        {/* Junction points */}
        {currentWire.map((point, index) => (
          <Circle
            key={index}
            x={point.x}
            y={point.y}
            radius={3}
            fill="#3b82f6"
            stroke="#1d4ed8"
            strokeWidth={1}
          />
        ))}
      </>
    );
  };

  return {
    handleStageClick,
    handleMouseMove,
    renderWirePreview,
    isDrawing,
    currentWire,
  };
};

// Wire rendering component for completed wires
interface WireRendererProps {
  wires: CanvasObject[];
  onWireSelect?: (wireId: string) => void;
}

export const WireRenderer: React.FC<WireRendererProps> = ({ wires, onWireSelect }) => {
  return (
    <>
      {wires
        .filter(obj => obj.type === 'wire' && obj.visible)
        .map((wire) => {
          // For now, render a simple line from stored x,y
          // In a real implementation, you'd store the full path
          return (
            <React.Fragment key={wire.id}>
              {/* Wire line */}
              <Line
                points={[wire.x, wire.y, wire.x + 50, wire.y]} // Simplified for demo
                stroke={wire.selected ? '#ef4444' : '#374151'}
                strokeWidth={wire.selected ? 3 : 2}
                onClick={() => onWireSelect?.(wire.id)}
              />
              
              {/* Junction points */}
              <Circle
                x={wire.x}
                y={wire.y}
                radius={2}
                fill="#374151"
              />
              
              <Circle
                x={wire.x + 50}
                y={wire.y}
                radius={2}
                fill="#374151"
              />
            </React.Fragment>
          );
        })}
    </>
  );
};
