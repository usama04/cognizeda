import React, { useState, useCallback } from 'react';
import { Line, Circle, Text, Group } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { snapToGrid, getActiveGridSize } from '../../utils/grid';

// Simple ID generation
const generateId = () => `pin_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export enum PinType {
  INPUT = 'input',
  OUTPUT = 'output',
  BIDIRECTIONAL = 'bidirectional',
  PASSIVE = 'passive',
  POWER_IN = 'power_in',
  POWER_OUT = 'power_out',
  UNCONNECTED = 'unconnected',
  OPEN_COLLECTOR = 'open_collector',
  OPEN_EMITTER = 'open_emitter',
  NC = 'nc',
  TRISTATE = 'tristate'
}

export enum PinOrientation {
  RIGHT = 0,
  UP = 90,
  LEFT = 180,
  DOWN = 270
}

export const usePinTool = (options: { isActive: boolean }) => {
  const { isActive } = options;
  const [currentPosition, setCurrentPosition] = useState<{ x: number; y: number } | null>(null);
  const [pinNumber, setPinNumber] = useState(1);
  const [previewRotation, setPreviewRotation] = useState(0);
  
  const { gridConfig, addObject, zoom } = useCanvasStore();

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    if (gridConfig.snap) {
      // Use appropriate grid size based on zoom level
      // For pins, we should prefer finer grids when zoomed in to allow precise placement
      const useFinestGrid = e.evt.altKey; // Alt key forces finest grid
      const activeGridSize = getActiveGridSize(gridConfig.size, zoom, useFinestGrid);
      const snappedPos = snapToGrid(pos, activeGridSize);
      setCurrentPosition(snappedPos);
    } else {
      setCurrentPosition(pos);
    }
  }, [isActive, gridConfig, zoom]);

  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive || !currentPosition) return;
    
    // Create pin object
    const pinObject = {
      id: generateId(),
      type: 'pin' as const,
      x: currentPosition.x,
      y: currentPosition.y,
      rotation: previewRotation,
      selected: false,
      locked: false,
      visible: true,
      properties: {
        pinNumber: pinNumber.toString(),
        pinName: `Pin${pinNumber}`,
        pinType: PinType.PASSIVE,
        length: 20,
        orientation: PinOrientation.LEFT,
        nameVisible: true,
        numberVisible: true,
      },
      layerId: 'default',
    };
    
    addObject(pinObject);
    
    // Increment pin number for next pin
    setPinNumber(pinNumber + 1);
  }, [isActive, currentPosition, pinNumber, addObject]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    // Rotate preview with R key
    if (e.key === 'r' || e.key === 'R') {
      setPreviewRotation((prev) => (prev + 90) % 360);
    }
  }, [isActive]);

  React.useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const renderPreview = () => {
    if (!isActive || !currentPosition) return null;
    
    const rotation = previewRotation;
    
    return (
      <Group x={currentPosition.x} y={currentPosition.y} rotation={rotation}>
        {/* Pin line */}
        <Line
          points={[0, 0, -20, 0]}
          stroke="#0066cc"
          strokeWidth={2}
        />
        {/* Pin connection circle */}
        <Circle
          x={0}
          y={0}
          radius={3}
          fill="#0066cc"
          stroke="#0066cc"
        />
        {/* Pin number preview */}
        <Text
          x={-30}
          y={-10}
          text={pinNumber.toString()}
          fontSize={12}
          fill="#0066cc"
        />
      </Group>
    );
  };

  return {
    handleMouseMove,
    handleMouseDown,
    renderPreview,
  };
};

// Renderer for existing pins
export const PinRenderer: React.FC<{
  pins: any[];
  onPinSelect?: (id: string, event: KonvaEventObject<MouseEvent>) => void;
}> = ({ pins, onPinSelect }) => {
  return (
    <>
      {pins
        .filter(obj => obj.type === 'pin')
        .map(pin => {
          const length = pin.properties?.length || 20;
          // Always use LEFT orientation for the base shape, rotation will handle the actual orientation
          const points = [0, 0, -length, 0];
          
          return (
            <Group
              key={pin.id}
              x={pin.x}
              y={pin.y}
              rotation={pin.rotation || 0}
              onClick={(e) => onPinSelect?.(pin.id, e)}
              onMouseDown={(e) => onPinSelect?.(pin.id, e)}
            >
              {/* Pin line */}
              <Line
                points={points}
                stroke="#000000"
                strokeWidth={2}
              />
              {/* Pin connection circle */}
              <Circle
                x={0}
                y={0}
                radius={3}
                fill="#000000"
                stroke="#000000"
              />
              {/* Pin number */}
              {pin.properties?.numberVisible !== false && (
                <Text
                  x={-length - 15}
                  y={-10}
                  text={pin.properties?.pinNumber || '1'}
                  fontSize={10}
                  fill="#000000"
                />
              )}
              {/* Pin name */}
              {pin.properties?.nameVisible !== false && (
                <Text
                  x={-length - 15}
                  y={5}
                  text={pin.properties?.pinName || ''}
                  fontSize={10}
                  fill="#000000"
                />
              )}
            </Group>
          );
        })}
    </>
  );
};