import React from 'react';
import { Group, Rect, Text } from 'react-konva';
import type { ComponentResponse } from '../../types/api';
import type { PinConnection } from '../../types/canvas';
import { KiCadSymbolRenderer, getKiCadSymbolPins } from './KiCadSymbolRenderer';
import { parseKiCadSymbol } from '../../utils/kicadSymbolParserV3';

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
const getComponentPins = (component: ComponentResponse, x: number, y: number, rotation: number = 0): PinConnection[] => {
  // Use the KiCad parser to get pins
  if (component.symbol_data && component.symbol_data.trim() !== '') {
    return getKiCadSymbolPins(component, x, y, rotation);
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
  // Try to parse symbol data if available
  if (component.symbol_data && component.symbol_data.trim() !== '') {
    const testParse = parseKiCadSymbol(component.symbol_data);
    if (testParse) {
      // Symbol parsed successfully, use KiCad renderer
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
  }
  
  // If no symbol data or parse failed, show a simple placeholder
  console.warn(`No symbol data available for ${component.name} (${component.reference_prefix})`);
  
  // Apply mirror transformation
  const scaleX = mirror === 'horizontal' ? -scale : scale;
  const scaleY = mirror === 'vertical' ? -scale : scale;
  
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
        fill="white"
        stroke={selected ? "#f59e0b" : "#374151"}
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
            fill={selected ? "#f59e0b" : "#374151"}
            fontFamily="Arial"
            fontStyle="bold"
          />
          
          {/* Value */}
          <Text
            x={-20}
            y={17.5}
            text={value || component.name}
            fontSize={8}
            fill="#6b7280"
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
