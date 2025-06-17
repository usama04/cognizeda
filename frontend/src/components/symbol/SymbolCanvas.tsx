import React, { useEffect, useState } from 'react';
import { Group, Rect, Line, Circle, Text } from 'react-konva';
import { useSymbolStore } from '../../stores/symbolStore';
import { SymbolGrid } from './SymbolGrid';
import { SymbolPin } from './SymbolPin';
import { SymbolShape } from './SymbolShape';
import { PinTool } from './tools/PinTool';
import { RectangleTool } from './tools/RectangleTool';
import { CircleTool } from './tools/CircleTool';
import { PolylineTool } from './tools/PolylineTool';
import { TextTool } from './tools/TextTool';
import Konva from 'konva';

interface SymbolCanvasProps {
  stageRef: React.RefObject<Konva.Stage>;
  width: number;
  height: number;
  scale: number;
  position: { x: number; y: number };
}

export const SymbolCanvas: React.FC<SymbolCanvasProps> = ({
  stageRef,
  width,
  height,
  scale,
  position,
}) => {
  const { objects, selectedObjectIds, mode, gridEnabled, gridSize } = useSymbolStore();
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const stage = stageRef.current;
      if (!stage) return;

      const pointerPosition = stage.getPointerPosition();
      if (pointerPosition) {
        const x = (pointerPosition.x - position.x) / scale;
        const y = (pointerPosition.y - position.y) / scale;
        
        if (gridEnabled) {
          const snappedX = Math.round(x / gridSize) * gridSize;
          const snappedY = Math.round(y / gridSize) * gridSize;
          setMousePos({ x: snappedX, y: snappedY });
        } else {
          setMousePos({ x, y });
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [stageRef, position, scale, gridEnabled, gridSize]);

  // Calculate the center origin point
  const centerX = width / 2 / scale - position.x / scale;
  const centerY = height / 2 / scale - position.y / scale;

  return (
    <Group>
      {/* Grid */}
      {gridEnabled && (
        <SymbolGrid
          width={width / scale}
          height={height / scale}
          gridSize={gridSize}
          offset={{ x: position.x / scale, y: position.y / scale }}
        />
      )}

      {/* Origin crosshair */}
      <Group x={centerX} y={centerY}>
        <Line
          points={[-20, 0, 20, 0]}
          stroke="#ff0000"
          strokeWidth={1}
          opacity={0.5}
        />
        <Line
          points={[0, -20, 0, 20]}
          stroke="#ff0000"
          strokeWidth={1}
          opacity={0.5}
        />
        <Circle
          x={0}
          y={0}
          radius={3}
          fill="#ff0000"
          opacity={0.5}
        />
      </Group>

      {/* Symbol objects */}
      <Group x={centerX} y={centerY}>
        {objects.map((obj) => {
          const isSelected = selectedObjectIds.includes(obj.id);
          
          if (obj.type === 'pin') {
            return (
              <SymbolPin
                key={obj.id}
                pin={obj.data as any}
                isSelected={isSelected}
                onSelect={(selected) => {
                  const store = useSymbolStore.getState();
                  if (selected) {
                    store.addToSelection(obj.id);
                  } else {
                    store.removeFromSelection(obj.id);
                  }
                }}
              />
            );
          } else if (obj.type === 'shape') {
            return (
              <SymbolShape
                key={obj.id}
                shape={obj.data as any}
                isSelected={isSelected}
                onSelect={(selected) => {
                  const store = useSymbolStore.getState();
                  if (selected) {
                    store.addToSelection(obj.id);
                  } else {
                    store.removeFromSelection(obj.id);
                  }
                }}
              />
            );
          }
          return null;
        })}
      </Group>

      {/* Drawing tools */}
      <Group x={centerX} y={centerY}>
        {mode === 'pin' && (
          <PinTool
            mousePos={{ x: mousePos.x - centerX, y: mousePos.y - centerY }}
            gridSize={gridSize}
            gridEnabled={gridEnabled}
          />
        )}
        {mode === 'rectangle' && (
          <RectangleTool
            mousePos={{ x: mousePos.x - centerX, y: mousePos.y - centerY }}
            gridSize={gridSize}
            gridEnabled={gridEnabled}
          />
        )}
        {mode === 'circle' && (
          <CircleTool
            mousePos={{ x: mousePos.x - centerX, y: mousePos.y - centerY }}
            gridSize={gridSize}
            gridEnabled={gridEnabled}
          />
        )}
        {mode === 'polyline' && (
          <PolylineTool
            mousePos={{ x: mousePos.x - centerX, y: mousePos.y - centerY }}
            gridSize={gridSize}
            gridEnabled={gridEnabled}
          />
        )}
        {mode === 'text' && (
          <TextTool
            mousePos={{ x: mousePos.x - centerX, y: mousePos.y - centerY }}
            gridSize={gridSize}
            gridEnabled={gridEnabled}
          />
        )}
      </Group>

      {/* Cursor position indicator */}
      <Text
        x={10}
        y={height / scale - 30}
        text={`X: ${Math.round(mousePos.x - centerX)}, Y: ${Math.round(-(mousePos.y - centerY))}`}
        fontSize={12}
        fill="#666"
      />
    </Group>
  );
};
