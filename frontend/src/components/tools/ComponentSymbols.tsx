import React from 'react';
import { Group, Rect, Text, Line, Circle } from 'react-konva';
import type { ComponentResponse } from '../../types/api';
import type { PinConnection } from '../../types/canvas';
import { KiCadSymbolRenderer, getKiCadSymbolPins } from './KiCadSymbolRenderer';
import { parseKiCadSymbol } from '../../utils/kicadSymbolParserV3';
import { isExtendedSymbol } from '../../utils/symbolResolver';

interface ComponentSymbolProps {
  component: ComponentResponse;
  x: number;
  y: number;
  rotation?: number;
  scale?: number;
  selected?: boolean;
  reference?: string;
  value?: string;
  showLabels?: boolean;
  mirror?: 'not_mirrored' | 'horizontal' | 'vertical';
  showPinNames?: boolean;
  showPinNumbers?: boolean;
}

// Helper function to get pin positions for a component
const getComponentPins = async (component: ComponentResponse, x: number, y: number, rotation: number = 0): Promise<PinConnection[]> => {
  // Use the KiCad parser to get pins - ensure symbol_data is a non-empty string
  if (component.symbol_data && typeof component.symbol_data === 'string' && component.symbol_data.trim() !== '') {
    return await getKiCadSymbolPins(component, x, y, rotation);
  }

  // Return empty array if no symbol data
  return [];
};

// Main component symbol renderer
export const ComponentSymbol: React.FC<ComponentSymbolProps> = ({
  component,
  x,
  y,
  rotation = 0,
  scale = 1,
  selected = false,
  reference,
  value,
  showLabels = true,
  mirror = 'not_mirrored',
  showPinNames = true,
  showPinNumbers = false,
}) => {
  // Apply mirror transformation
  const scaleX = mirror === 'horizontal' ? -scale : scale;
  const scaleY = mirror === 'vertical' ? -scale : scale;
  
  // Try to parse symbol data if available - ensure it's a non-empty string
  if (component.symbol_data && typeof component.symbol_data === 'string' && component.symbol_data.trim() !== '' && component.symbol_data !== '{}') {
    // Check if it's KiCad format (starts with parentheses)
    if (component.symbol_data.trim().startsWith('(')) {
      // For extended symbols, always use KiCadSymbolRenderer (it will resolve the parent)
      if (isExtendedSymbol(component)) {
        return (
          <KiCadSymbolRenderer
            component={component}
            x={x}
            y={y}
            rotation={rotation}
            scale={scale}
            selected={selected}
            reference={reference}
            value={value}
            showLabels={showLabels}
            mirror={mirror}
            showPinNames={showPinNames}
            showPinNumbers={showPinNumbers}
          />
        );
      }
      
      // For regular symbols, check if they can be parsed
      const testParse = parseKiCadSymbol(component.symbol_data);
      if (testParse && (testParse.shapes.length > 0 || testParse.pins.length > 0)) {
        return (
          <KiCadSymbolRenderer
            component={component}
            x={x}
            y={y}
            rotation={rotation}
            scale={scale}
            selected={selected}
            reference={reference}
            value={value}
            showLabels={showLabels}
            mirror={mirror}
            showPinNames={showPinNames}
            showPinNumbers={showPinNumbers}
          />
        );
      }
    } else {
      // Try custom JSON format
      try {
        const customData = JSON.parse(component.symbol_data);
        if (customData.units && Array.isArray(customData.units)) {
          // Render custom symbol format
          return (
            <Group
              x={x}
              y={y}
              rotation={rotation}
              scaleX={scaleX}
              scaleY={scaleY}
            >
              {/* Render shapes from all units */}
              {customData.units.map((unit: any, unitIndex: number) => (
                <Group key={unitIndex}>
                  {/* Render shapes */}
                  {unit.shapes?.map((shape: any, shapeIndex: number) => {
                    if (shape.type === 'rectangle') {
                      return (
                        <Rect
                          key={`shape_${shapeIndex}`}
                          x={shape.start[0]}
                          y={shape.start[1]}
                          width={shape.end[0] - shape.start[0]}
                          height={shape.end[1] - shape.start[1]}
                          fill={shape.fill?.type === 'none' ? 'transparent' : '#111111'}
                          stroke={selected ? "#f59e0b" : "#E5E5E5"}
                          strokeWidth={shape.stroke?.width || 1}
                        />
                      );
                    } else if (shape.type === 'circle') {
                      return (
                        <Circle
                          key={`shape_${shapeIndex}`}
                          x={shape.center[0]}
                          y={shape.center[1]}
                          radius={shape.radius}
                          fill={shape.fill?.type === 'none' ? 'transparent' : '#111111'}
                          stroke={selected ? "#f59e0b" : "#E5E5E5"}
                          strokeWidth={shape.stroke?.width || 1}
                        />
                      );
                    } else if (shape.type === 'polyline' && shape.points?.length > 0) {
                      const points = shape.points.flat();
                      return (
                        <Line
                          key={`shape_${shapeIndex}`}
                          points={points}
                          stroke={selected ? "#f59e0b" : "#E5E5E5"}
                          strokeWidth={shape.stroke?.width || 1}
                        />
                      );
                    }
                    return null;
                  })}
                  
                  {/* Render pins */}
                  {unit.pins?.map((pin: any, pinIndex: number) => {
                    const pinX = pin.position[0];
                    const pinY = pin.position[1];
                    const pinAngle = pin.angle || 0;
                    const length = pin.length || 2.54;
                    
                    // Calculate pin line endpoints based on angle
                    let endX = pinX;
                    let endY = pinY;
                    if (pinAngle === 0 || pinAngle === 360) { // Right
                      endX = pinX + length;
                    } else if (pinAngle === 90) { // Up
                      endY = pinY - length;
                    } else if (pinAngle === 180) { // Left
                      endX = pinX - length;
                    } else if (pinAngle === 270) { // Down
                      endY = pinY + length;
                    }
                    
                    return (
                      <Group key={`pin_${pinIndex}`}>
                        <Line
                          points={[pinX, pinY, endX, endY]}
                          stroke={selected ? "#f59e0b" : "#E5E5E5"}
                          strokeWidth={1}
                        />
                        <Circle
                          x={pinX}
                          y={pinY}
                          radius={2}
                          fill={selected ? "#f59e0b" : "#E5E5E5"}
                        />
                      </Group>
                    );
                  })}
                </Group>
              ))}
              
              {/* Labels */}
              {showLabels && (
                <Group>
                  <Text
                    x={-20}
                    y={-25}
                    text={reference || `${component.reference_prefix}?`}
                    fontSize={10}
                    fill={selected ? "#f59e0b" : "#E5E5E5"}
                    fontFamily="Arial"
                    fontStyle="bold"
                  />
                  <Text
                    x={-20}
                    y={20}
                    text={value || component.name}
                    fontSize={8}
                    fill="#6b7280"
                    fontFamily="Arial"
                    width={40}
                    ellipsis={true}
                  />
                </Group>
              )}
            </Group>
          );
        }
      } catch (e) {
        console.error('Failed to parse JSON symbol data:', e);
      }
    }
  }
  
  // If no symbol data or parse failed, show a simple placeholder
  console.warn(`No valid symbol data for ${component.name} (${component.reference_prefix})`);
  
  return (
    <Group
      x={x}
      y={y}
      rotation={rotation}
      scaleX={scaleX}
      scaleY={scaleY}
    >
      {/* Simple placeholder rectangle */}
      <Rect
        x={-15}
        y={-7.5}
        width={30}
        height={15}
        fill="#111111"
        stroke={selected ? "#f59e0b" : "#E5E5E5"}
        strokeWidth={selected ? 2 : 1.5}
      />
      
      {/* Labels */}
      {showLabels && (
        <Group>
          {/* Reference */}
          <Text
            x={-20}
            y={-17.5}
            text={reference || `${component.reference_prefix}?`}
            fontSize={10}
            fill={selected ? "#f59e0b" : "#E5E5E5"}
            fontFamily="Arial"
            fontStyle="bold"
          />
          
          {/* Value */}
          <Text
            x={-20}
            y={17.5}
            text={value || component.name}
            fontSize={8}
            fill="#999999"
            fontFamily="Arial"
            width={40}
            ellipsis={true}
          />
        </Group>
      )}
      
      {/* Selection indicator */}
      {selected && (
        <Rect
          x={-25}
          y={-22.5}
          width={50}
          height={45}
          stroke="#f59e0b"
          strokeWidth={1}
          dash={[3, 3]}
          fill="transparent"
        />
      )}
    </Group>
  );
};

// Export the pin calculation function
export { getComponentPins };
