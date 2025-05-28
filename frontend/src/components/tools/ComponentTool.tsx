import React, { useState, useCallback } from 'react';
import { Rect, Text, Group, Circle } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import { type CanvasObject, type Point } from '../../types/canvas';
import type { ComponentResponse } from '../../types/api';
import Konva from 'konva';

interface ComponentToolProps {
  isActive: boolean;
  selectedComponent?: ComponentResponse | null;
  onComponentPlace?: (component: ComponentResponse, position: Point) => void;
}

export const useComponentTool = ({ 
  isActive, 
  selectedComponent, 
  onComponentPlace 
}: ComponentToolProps) => {
  const [previewPosition, setPreviewPosition] = useState<Point | null>(null);
  const [rotation, setRotation] = useState(0);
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

  // Handle mouse move for component preview
  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive || !selectedComponent) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    const snappedPoint = snapToGrid(pointerPosition);
    setPreviewPosition(snappedPoint);
  }, [isActive, selectedComponent, snapToGrid]);

  // Handle component placement
  const handleStageClick = useCallback((_e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive || !selectedComponent || !previewPosition) return;
    
    // Generate unique reference designator
    const refCounter = Math.floor(Math.random() * 1000);
    const reference = `${selectedComponent.reference_prefix}${refCounter}`;
    
    // Create component object
    const componentObject: CanvasObject = {
      id: `comp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'component',
      layerId: 'default',
      x: previewPosition.x,
      y: previewPosition.y,
      rotation: rotation,
      selected: false,
      locked: false,
      visible: true,
      reference: reference,
      value: selectedComponent.name,
    };
    
    addObject(componentObject);
    onComponentPlace?.(selectedComponent, previewPosition);
    
    // Reset preview
    setPreviewPosition(null);
  }, [isActive, selectedComponent, previewPosition, rotation, addObject, onComponentPlace]);

  // Handle key events for rotation
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    if (e.key === 'r' || e.key === 'R') {
      // Rotate component 90 degrees
      setRotation(prev => (prev + 90) % 360);
    } else if (e.key === 'Escape') {
      // Cancel placement
      setPreviewPosition(null);
    }
  }, [isActive]);

  // Set up event listeners
  React.useEffect(() => {
    if (isActive) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isActive, handleKeyDown]);

  // Render component preview
  const renderComponentPreview = () => {
    if (!isActive || !selectedComponent || !previewPosition) return null;
    
    return (
      <Group
        x={previewPosition.x}
        y={previewPosition.y}
        rotation={rotation}
        opacity={0.7}
      >
        {/* Component body */}
        <Rect
          x={-20}
          y={-10}
          width={40}
          height={20}
          fill="#e5e7eb"
          stroke="#3b82f6"
          strokeWidth={2}
          dash={[5, 5]}
        />
        
        {/* Component reference */}
        <Text
          x={-15}
          y={-8}
          text={`${selectedComponent.reference_prefix}?`}
          fontSize={10}
          fill="#3b82f6"
          fontFamily="Arial"
        />
        
        {/* Component value/name */}
        <Text
          x={-15}
          y={2}
          text={selectedComponent.name.substring(0, 8)}
          fontSize={8}
          fill="#6b7280"
          fontFamily="Arial"
        />
        
        {/* Pin indicators (simplified) */}
        <Circle x={-20} y={0} radius={2} fill="#3b82f6" />
        <Circle x={20} y={0} radius={2} fill="#3b82f6" />
      </Group>
    );
  };

  return {
    handleStageClick,
    handleMouseMove,
    renderComponentPreview,
    previewPosition,
    rotation,
  };
};

// Component rendering for placed components
interface ComponentRendererProps {
  components: CanvasObject[];
  onComponentSelect?: (componentId: string) => void;
}

export const ComponentRenderer: React.FC<ComponentRendererProps> = ({ 
  components, 
  onComponentSelect 
}) => {
  return (
    <>
      {components
        .filter(obj => obj.type === 'component' && obj.visible)
        .map((component) => (
          <Group
            key={component.id}
            x={component.x}
            y={component.y}
            rotation={component.rotation || 0}
            onClick={() => onComponentSelect?.(component.id)}
          >
            {/* Component body */}
            <Rect
              x={-20}
              y={-10}
              width={40}
              height={20}
              fill={component.selected ? "#fef3c7" : "#f3f4f6"}
              stroke={component.selected ? "#f59e0b" : "#6b7280"}
              strokeWidth={component.selected ? 2 : 1}
            />
            
            {/* Component reference */}
            <Text
              x={-15}
              y={-8}
              text={component.reference || 'REF?'}
              fontSize={10}
              fill="#374151"
              fontFamily="Arial"
            />
            
            {/* Component value */}
            <Text
              x={-15}
              y={2}
              text={(component.value || '').substring(0, 8)}
              fontSize={8}
              fill="#6b7280"
              fontFamily="Arial"
            />
            
            {/* Pins */}
            <Circle x={-20} y={0} radius={2} fill="#374151" />
            <Circle x={20} y={0} radius={2} fill="#374151" />
            
            {/* Selection indicator */}
            {component.selected && (
              <Rect
                x={-25}
                y={-15}
                width={50}
                height={30}
                stroke="#f59e0b"
                strokeWidth={1}
                dash={[3, 3]}
                fill="transparent"
              />
            )}
          </Group>
        ))}
    </>
  );
};
