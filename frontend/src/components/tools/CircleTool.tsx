import React, { useState, useCallback } from 'react';
import { Circle } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { snapToGrid } from '../../utils/grid';

// Simple ID generation
const generateId = () => `circle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export const useCircleTool = (options: { isActive: boolean }) => {
  const { isActive } = options;
  const [isDrawing, setIsDrawing] = useState(false);
  const [centerPoint, setCenterPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentRadius, setCurrentRadius] = useState(0);
  
  const { gridConfig, addObject } = useCanvasStore();

  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    // For symbol editor, use 50 mil (5 pixel) grid
    const gridSize = 5; // 50 mil = 5 pixels
    const snappedPos = gridConfig.snap ? snapToGrid(pos, gridSize) : pos;
    
    setCenterPoint(snappedPos);
    setCurrentRadius(0);
    setIsDrawing(true);
  }, [isActive, gridConfig]);

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive || !isDrawing || !centerPoint) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    // Calculate radius
    const dx = pos.x - centerPoint.x;
    const dy = pos.y - centerPoint.y;
    const radius = Math.sqrt(dx * dx + dy * dy);
    
    setCurrentRadius(radius);
  }, [isActive, isDrawing, centerPoint]);

  const handleMouseUp = useCallback(() => {
    if (!isActive || !isDrawing || !centerPoint || currentRadius < 1) return;
    
    // Create circle object
      const circleObject = {
        id: generateId(),
        type: 'circle' as const,
        x: centerPoint.x,
        y: centerPoint.y,
        rotation: 0,
        selected: false,
        locked: false,
        visible: true,
        properties: {
          radius: currentRadius,
          strokeColor: '#E5E5E5',
          fillColor: 'transparent',
          strokeWidth: 1,
        },
        layerId: 'default',
      };
    
    addObject(circleObject);
    
    // Reset drawing state
    setIsDrawing(false);
    setCenterPoint(null);
    setCurrentRadius(0);
  }, [isActive, isDrawing, centerPoint, currentRadius, addObject]);

  const renderPreview = () => {
    if (!isActive || !isDrawing || !centerPoint) return null;
    
    return (
      <Circle
        x={centerPoint.x}
        y={centerPoint.y}
        radius={currentRadius}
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

// Renderer for existing circles
export const CircleRenderer: React.FC<{
  circles: any[];
  onCircleSelect?: (id: string, event: KonvaEventObject<MouseEvent>) => void;
}> = ({ circles, onCircleSelect }) => {
  return (
    <>
      {circles
        .filter(obj => obj.type === 'circle')
        .map(circle => (
          <Circle
            key={circle.id}
            x={circle.x}
            y={circle.y}
            radius={circle.properties?.radius || 10}
            rotation={circle.rotation || 0}
            stroke={circle.properties?.strokeColor || '#E5E5E5'}
            strokeWidth={circle.properties?.strokeWidth || 1}
            fill={circle.properties?.fillColor || 'transparent'}
            onClick={(e) => onCircleSelect?.(circle.id, e)}
            onMouseDown={(e) => onCircleSelect?.(circle.id, e)}
          />
        ))}
    </>
  );
};