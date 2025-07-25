import React, { useState, useRef, useCallback } from 'react';
import { Rect } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { snapToGrid, getActiveGridSize } from '../../utils/grid';

// Simple ID generation
const generateId = () => `rect_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export const useRectangleTool = (options: { isActive: boolean }) => {
  const { isActive } = options;
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentPoint, setCurrentPoint] = useState<{ x: number; y: number } | null>(null);
  
  const { gridConfig, addObject, zoom } = useCanvasStore();

  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    if (gridConfig.snap) {
      const useFinestGrid = e.evt.altKey;
      const activeGridSize = getActiveGridSize(gridConfig.size, zoom, useFinestGrid);
      const snappedPos = snapToGrid(pos, activeGridSize);
      setStartPoint(snappedPos);
      setCurrentPoint(snappedPos);
    } else {
      setStartPoint(pos);
      setCurrentPoint(pos);
    }
    setIsDrawing(true);
  }, [isActive, gridConfig, zoom]);

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive || !isDrawing || !startPoint) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    if (gridConfig.snap) {
      const useFinestGrid = e.evt.altKey;
      const activeGridSize = getActiveGridSize(gridConfig.size, zoom, useFinestGrid);
      const snappedPos = snapToGrid(pos, activeGridSize);
      setCurrentPoint(snappedPos);
    } else {
      setCurrentPoint(pos);
    }
  }, [isActive, isDrawing, startPoint, gridConfig, zoom]);

  const handleMouseUp = useCallback(() => {
    if (!isActive || !isDrawing || !startPoint || !currentPoint) return;
    
    // Create rectangle object
    const width = currentPoint.x - startPoint.x;
    const height = currentPoint.y - startPoint.y;
    
    // Only add if rectangle has some size
    if (Math.abs(width) > 1 && Math.abs(height) > 1) {
      const rectangleObject = {
        id: generateId(),
        type: 'rectangle' as const,
        x: Math.min(startPoint.x, currentPoint.x),
        y: Math.min(startPoint.y, currentPoint.y),
        width: Math.abs(width),
        height: Math.abs(height),
        rotation: 0,
        selected: false,
        locked: false,
        visible: true,
        properties: {
          strokeColor: '#E5E5E5',
          fillColor: 'transparent',
          strokeWidth: 1,
        },
        layerId: 'default',
      };
      
      addObject(rectangleObject);
    }
    
    // Reset drawing state
    setIsDrawing(false);
    setStartPoint(null);
    setCurrentPoint(null);
  }, [isActive, isDrawing, startPoint, currentPoint, addObject]);

  const renderPreview = () => {
    if (!isActive || !isDrawing || !startPoint || !currentPoint) return null;
    
    const width = currentPoint.x - startPoint.x;
    const height = currentPoint.y - startPoint.y;
    
    return (
      <Rect
        x={Math.min(startPoint.x, currentPoint.x)}
        y={Math.min(startPoint.y, currentPoint.y)}
        width={Math.abs(width)}
        height={Math.abs(height)}
        stroke="#0066cc"
        strokeWidth={1}
        fill="transparent"
        dash={[5, 5]}
      />
    );
  };

  return {
    isDrawing,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    renderPreview,
  };
};

// Renderer for existing rectangles
export const RectangleRenderer: React.FC<{
  rectangles: any[];
  onRectangleSelect?: (id: string, event: KonvaEventObject<MouseEvent>) => void;
}> = ({ rectangles, onRectangleSelect }) => {
  return (
    <>
      {rectangles
        .filter(obj => obj.type === 'rectangle')
        .map(rect => (
          <Rect
            key={rect.id}
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            rotation={rect.rotation || 0}
            stroke={rect.properties?.strokeColor || '#E5E5E5'}
            strokeWidth={rect.properties?.strokeWidth || 1}
            fill={rect.properties?.fillColor || 'transparent'}
            onClick={(e) => onRectangleSelect?.(rect.id, e)}
            onMouseDown={(e) => onRectangleSelect?.(rect.id, e)}
          />
        ))}
    </>
  );
};