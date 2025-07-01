import React, { useState, useCallback } from 'react';
import { Group } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import { type CanvasObject, type Point } from '../../types/canvas';
import type { ComponentResponse } from '../../types/api';
import { ComponentSymbol, getComponentPins } from './ComponentSymbols';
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
  const { gridConfig, addObject, objects: existingObjects } = useCanvasStore();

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
    
    // Convert screen coordinates to world coordinates
    // Use Konva's built-in transformation methods
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);
    
    const snappedPoint = snapToGrid(worldPosition);
    setPreviewPosition(snappedPoint);
  }, [isActive, selectedComponent, snapToGrid]);

  // Handle component placement
  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive || !selectedComponent) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    // Convert screen coordinates to world coordinates
    // Use Konva's built-in transformation methods
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);
    
    const snappedPoint = snapToGrid(worldPosition);
    
    // Generate sequential reference designator
    const existingComponents = existingObjects.filter(obj => 
      obj.type === 'component' && 
      obj.reference?.startsWith(selectedComponent.reference_prefix)
    );
    
    // Find the highest number for this prefix
    let maxNumber = 0;
    existingComponents.forEach(comp => {
      if (comp.reference) {
        const numberPart = comp.reference.substring(selectedComponent.reference_prefix.length);
        const num = parseInt(numberPart, 10);
        if (!isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    });
    
    const reference = `${selectedComponent.reference_prefix}${maxNumber + 1}`;
    
    // Create component object
    const componentObject: CanvasObject = {
      id: `comp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'component',
      layerId: 'default',
      x: snappedPoint.x,
      y: snappedPoint.y,
      rotation: rotation,
      selected: false,
      locked: false,
      visible: true,
      reference: reference,
      value: selectedComponent.name,
      componentId: selectedComponent.id,
      // Store the component data for rendering
      componentData: {
        ...selectedComponent,
        symbol_data: selectedComponent.symbol_data  // Ensure symbol_data is included
      },
      // Store pin information for connections
      pins: getComponentPins(selectedComponent, snappedPoint.x, snappedPoint.y, rotation),
    };
    
    addObject(componentObject);
    onComponentPlace?.(selectedComponent, snappedPoint);
    
    // Reset preview
    setPreviewPosition(null);
  }, [isActive, selectedComponent, rotation, addObject, onComponentPlace, snapToGrid, existingObjects]);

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
      <Group opacity={0.7}>
        <ComponentSymbol
          component={selectedComponent}
          x={previewPosition.x}
          y={previewPosition.y}
          rotation={rotation}
          selected={false}
          reference={`${selectedComponent.reference_prefix}?`}
          value={selectedComponent.name}
          showLabels={true}
        />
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
  onComponentSelect?: (componentId: string, event: Konva.KonvaEventObject<MouseEvent>) => void;
  onComponentDoubleClick?: (componentId: string) => void;
}

export const ComponentRenderer: React.FC<ComponentRendererProps> = ({ 
  components, 
  onComponentSelect,
  onComponentDoubleClick
}) => {
  return (
    <>
      {components
        .filter(obj => obj.type === 'component' && obj.visible)
        .map((component) => {
          // Use stored component data if available, otherwise create a mock
          const componentData = component.componentData || {
            id: component.id,
            name: component.value || 'Unknown',
            reference_prefix: component.reference?.charAt(0) || 'U',
            component_type: 'generic',
            library_name: 'local',
            symbol_name: component.value || 'symbol',
            symbol_data: {},
            properties: {},
            is_active: true,
            is_verified: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          
          return (
            <Group
              key={component.id}
              name={component.id}
              onMouseDown={(e) => {
                e.cancelBubble = true; // Prevent event bubbling
                onComponentSelect?.(component.id, e);
              }}
              onDblClick={(e) => {
                e.cancelBubble = true; // Prevent event bubbling
                onComponentDoubleClick?.(component.id);
              }}
            >
              <ComponentSymbol
                component={componentData}
                x={component.x}
                y={component.y}
                rotation={component.rotation || 0}
                selected={component.selected}
                reference={component.reference}
                value={component.value}
                showLabels={true}
                mirror={component.mirror || 'not_mirrored'}
                showPinNames={component.showPinNames !== false}
                showPinNumbers={component.showPinNumbers === true}
              />
            </Group>
          );
        })}
    </>
  );
};
