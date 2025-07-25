import React, { useState, useCallback } from 'react';
import { Line, Circle } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { snapToGrid, getActiveGridSize } from '../../utils/grid';

// Simple ID generation
const generateId = () => `polyline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export const usePolylineTool = (options: { isActive: boolean }) => {
  const { isActive } = options;
  const [isDrawing, setIsDrawing] = useState(false);
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [currentPos, setCurrentPos] = useState<{ x: number; y: number } | null>(null);
  
  const { gridConfig, addObject, zoom } = useCanvasStore();

  // Handle mouse down for regular clicks
  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    // Prevent the click from being treated as double-click
    e.evt.preventDefault();
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    // For symbol editor, use 50 mil (5 pixel) grid to ensure KiCad compatibility
    const gridSize = 5; // 50 mil = 5 pixels
    const snappedPos = gridConfig.snap ? snapToGrid(pos, gridSize) : pos;
    
    if (!isDrawing) {
      // Start new polyline
      setPoints([snappedPos]);
      setIsDrawing(true);
    } else {
      // Add point to polyline
      setPoints(prev => [...prev, snappedPos]);
    }
  }, [isActive, isDrawing, gridConfig]);

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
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
    setCurrentPos(snappedPos);
  }, [isActive, gridConfig]);

  const handleDoubleClick = useCallback(() => {
    if (!isActive || !isDrawing) return;
    
    // Add the current position as the last point if we have one
    const finalPoints = currentPos && points.length > 0 ? [...points, currentPos] : points;
    
    // Only create if we have at least 2 points
    if (finalPoints.length < 2) return;
    
    // Create polyline object
      const polylineObject = {
        id: generateId(),
        type: 'polyline' as const,
        x: finalPoints[0].x,
        y: finalPoints[0].y,
        rotation: 0,
        selected: false,
        locked: false,
        visible: true,
        points: finalPoints,
        properties: {
          strokeColor: '#E5E5E5',
          fillColor: 'transparent',
          strokeWidth: 1,
          closed: false,
        },
        layerId: 'default',
      };
    
    addObject(polylineObject);
    
    // Reset state
    setIsDrawing(false);
    setPoints([]);
    setCurrentPos(null);
  }, [isActive, isDrawing, points, currentPos, addObject]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    if (e.key === 'Escape') {
      // Cancel current polyline
      setIsDrawing(false);
      setPoints([]);
      setCurrentPos(null);
    } else if (e.key === 'Enter' && isDrawing && points.length >= 2) {
      // Complete polyline
      handleDoubleClick();
    }
  }, [isActive, isDrawing, points, handleDoubleClick]);

  React.useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const renderPreview = () => {
    if (!isActive || !isDrawing || points.length === 0) return null;
    
    const previewPoints = currentPos ? [...points, currentPos] : points;
    const flatPoints = previewPoints.flatMap(p => [p.x, p.y]);
    
    return (
      <>
        <Line
          points={flatPoints}
          stroke="#0066cc"
          strokeWidth={1}
          fill="transparent"
          dash={[5, 5]}
        />
        {/* Show points */}
        {previewPoints.map((point, index) => (
          <Circle
            key={index}
            x={point.x}
            y={point.y}
            radius={3}
            fill="#0066cc"
          />
        ))}
      </>
    );
  };

  // Export isDrawing state so Canvas can check it
  return {
    isDrawing,
    handleMouseDown,
    handleMouseMove,
    handleDoubleClick,
    renderPreview,
  };
};

// Renderer for existing polylines
export const PolylineRenderer: React.FC<{
  polylines: any[];
  onPolylineSelect?: (id: string, event: KonvaEventObject<MouseEvent>) => void;
}> = ({ polylines, onPolylineSelect }) => {
  return (
    <>
      {polylines
        .filter(obj => obj.type === 'polyline')
        .map(polyline => {
          const points = polyline.points || [];
          const flatPoints = points.flatMap((p: any) => [p.x, p.y]);
          
          return (
            <Line
              key={polyline.id}
              points={flatPoints}
              stroke={polyline.properties?.strokeColor || '#E5E5E5'}
              strokeWidth={polyline.properties?.strokeWidth || 1}
              fill={polyline.properties?.fillColor || 'transparent'}
              closed={polyline.properties?.closed || false}
              onClick={(e) => onPolylineSelect?.(polyline.id, e)}
              onMouseDown={(e) => onPolylineSelect?.(polyline.id, e)}
            />
          );
        })}
    </>
  );
};