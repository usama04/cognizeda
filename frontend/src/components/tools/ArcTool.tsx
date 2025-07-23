import React, { useState, useCallback } from 'react';
import { Arc, Circle } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { snapToGrid } from '../../utils/grid';

// Simple ID generation
const generateId = () => `arc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export const useArcTool = (options: { isActive: boolean }) => {
  const { isActive } = options;
  const [step, setStep] = useState<'center' | 'radius' | 'angles' | null>(null);
  const [centerPoint, setCenterPoint] = useState<{ x: number; y: number } | null>(null);
  const [radius, setRadius] = useState(0);
  const [startAngle, setStartAngle] = useState(0);
  const [endAngle, setEndAngle] = useState(0);
  const [currentPos, setCurrentPos] = useState<{ x: number; y: number } | null>(null);
  
  const { gridConfig, addObject } = useCanvasStore();
  
  // For symbol editor, use coarser grid to ensure KiCad compatibility
  const getSymbolEditorGrid = () => {
    // In symbol editor, use minimum 50 mil (5 pixel) grid
    return Math.max(5, gridConfig.size / 2);
  };

  const calculateAngle = (center: { x: number; y: number }, point: { x: number; y: number }) => {
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    let angle = Math.atan2(dy, dx) * (180 / Math.PI);
    if (angle < 0) angle += 360;
    return angle;
  };

  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    // Use coarser grid for symbol editor
    const symbolGrid = getSymbolEditorGrid();
    const snappedPos = gridConfig.snap ? snapToGrid(pos, symbolGrid) : pos;
    
    if (!step) {
      // First click - set center
      setCenterPoint(snappedPos);
      setStep('radius');
    } else if (step === 'radius') {
      // Second click - set radius
      const dx = snappedPos.x - centerPoint!.x;
      const dy = snappedPos.y - centerPoint!.y;
      const r = Math.sqrt(dx * dx + dy * dy);
      setRadius(r);
      setStartAngle(calculateAngle(centerPoint!, snappedPos));
      setStep('angles');
    } else if (step === 'angles') {
      // Third click - set end angle and create arc
      const angle = calculateAngle(centerPoint!, snappedPos);
      
      // Create arc object
      const arcObject = {
        id: generateId(),
        type: 'arc' as const,
        x: centerPoint!.x,
        y: centerPoint!.y,
        rotation: 0,
        selected: false,
        locked: false,
        visible: true,
        properties: {
          radius: radius,
          startAngle: startAngle,
          endAngle: angle,
          strokeColor: '#000000',
          fillColor: 'transparent',
          strokeWidth: 1,
        },
        layerId: 'default',
      };
      
      addObject(arcObject);
      
      // Reset state
      setStep(null);
      setCenterPoint(null);
      setRadius(0);
      setStartAngle(0);
      setEndAngle(0);
      setCurrentPos(null);
    }
  }, [isActive, step, centerPoint, radius, startAngle, gridConfig, addObject]);

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    setCurrentPos(pos);
    
    if (step === 'radius' && centerPoint) {
      const dx = pos.x - centerPoint.x;
      const dy = pos.y - centerPoint.y;
      setRadius(Math.sqrt(dx * dx + dy * dy));
    } else if (step === 'angles' && centerPoint) {
      setEndAngle(calculateAngle(centerPoint, pos));
    }
  }, [isActive, step, centerPoint]);

  const handleMouseUp = () => {
    // This tool progresses on mouse down, but we need this for the canvas handler
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    if (e.key === 'Escape') {
      // Cancel current arc drawing
      setStep(null);
      setCenterPoint(null);
      setRadius(0);
      setStartAngle(0);
      setEndAngle(0);
      setCurrentPos(null);
    }
  }, [isActive]);

  React.useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const renderPreview = () => {
    if (!isActive || !step) return null;
    
    if (step === 'radius' && centerPoint && currentPos) {
      // Show radius preview
      const dx = currentPos.x - centerPoint.x;
      const dy = currentPos.y - centerPoint.y;
      const r = Math.sqrt(dx * dx + dy * dy);
      
      return (
        <>
          <Circle
            x={centerPoint.x}
            y={centerPoint.y}
            radius={r}
            stroke="#0066cc"
            strokeWidth={1}
            fill="transparent"
            dash={[5, 5]}
            opacity={0.5}
          />
          <Circle
            x={centerPoint.x}
            y={centerPoint.y}
            radius={3}
            fill="#0066cc"
          />
        </>
      );
    } else if (step === 'angles' && centerPoint) {
      // Show arc preview
      return (
        <>
          <Arc
            x={centerPoint.x}
            y={centerPoint.y}
            innerRadius={radius}
            outerRadius={radius}
            angle={endAngle - startAngle}
            rotation={startAngle}
            stroke="#0066cc"
            strokeWidth={1}
            fill="transparent"
            dash={[5, 5]}
          />
          <Circle
            x={centerPoint.x}
            y={centerPoint.y}
            radius={3}
            fill="#0066cc"
          />
        </>
      );
    }
    
    return null;
  };

  return {
    step,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    renderPreview,
  };
};

// Renderer for existing arcs
export const ArcRenderer: React.FC<{
  arcs: any[];
  onArcSelect?: (id: string, event: KonvaEventObject<MouseEvent>) => void;
}> = ({ arcs, onArcSelect }) => {
  return (
    <>
      {arcs
        .filter(obj => obj.type === 'arc')
        .map(arc => (
          <Arc
            key={arc.id}
            x={arc.x}
            y={arc.y}
            innerRadius={arc.properties?.radius || 10}
            outerRadius={arc.properties?.radius || 10}
            angle={(arc.properties?.endAngle || 90) - (arc.properties?.startAngle || 0)}
            rotation={arc.properties?.startAngle || 0}
            stroke={arc.properties?.strokeColor || '#000000'}
            strokeWidth={arc.properties?.strokeWidth || 1}
            fill={arc.properties?.fillColor || 'transparent'}
            onClick={(e) => onArcSelect?.(arc.id, e)}
            onMouseDown={(e) => onArcSelect?.(arc.id, e)}
          />
        ))}
    </>
  );
};