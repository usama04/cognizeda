import React from 'react';
import { Group, Rect, Circle, Line, Path, Text } from 'react-konva';
import type { ComponentResponse } from '../../types/api';
import type { PinConnection } from '../../types/canvas';
import { parseKiCadSymbol, type ParsedSymbol, type SymbolShape } from '../../utils/kicadSymbolParserV3';

interface KiCadSymbolRendererProps {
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

// Render a single shape from parsed symbol data
const renderShape = (shape: SymbolShape, selected: boolean): React.ReactNode => {
  const stroke = selected ? '#f59e0b' : shape.stroke || '#374151';
  
  switch (shape.type) {
    case 'rectangle':
      const { start, end } = shape.data;
      return (
        <Rect
          x={Math.min(start.x, end.x)}
          y={Math.min(start.y, end.y)}
          width={Math.abs(end.x - start.x)}
          height={Math.abs(end.y - start.y)}
          fill={shape.fill}
          stroke={stroke}
          strokeWidth={shape.strokeWidth}
        />
      );
      
    case 'polyline':
      const points = shape.data.points.flatMap((p: any) => [p.x, p.y]);
      return (
        <Line
          points={points}
          stroke={stroke}
          strokeWidth={shape.strokeWidth}
          fill="transparent"
        />
      );
      
    case 'circle':
      return (
        <Circle
          x={shape.data.center.x}
          y={shape.data.center.y}
          radius={shape.data.radius}
          fill={shape.fill}
          stroke={stroke}
          strokeWidth={shape.strokeWidth}
        />
      );
      
    case 'arc':
      // Convert arc to path
      const arcStart = shape.data.start;
      const arcMid = shape.data.mid;
      const arcEnd = shape.data.end;
      // This is a simplified arc rendering - could be improved
      const path = `M ${arcStart.x},${arcStart.y} Q ${arcMid.x},${arcMid.y} ${arcEnd.x},${arcEnd.y}`;
      return (
        <Path
          data={path}
          stroke={stroke}
          strokeWidth={shape.strokeWidth}
          fill="transparent"
        />
      );
      
    case 'text':
      return (
          <Text
            x={shape.data.x}
            y={shape.data.y}
            text={shape.data.text}
            fontSize={shape.data.fontSize || 12}
            rotation={shape.data.angle || 0}
            fill={stroke}
            fontFamily="Arial"
          />
        );
      
      default:
        return null;
  }
};

// Calculate pin positions for connections
export const getKiCadSymbolPins = (
  component: ComponentResponse, 
  x: number, 
  y: number, 
  rotation: number = 0
): PinConnection[] => {
  const parsed = parseKiCadSymbol(component.symbol_data);
  if (!parsed) return [];
  
  // Calculate center offset (same as in renderer)
  const centerX = (parsed.bounds.minX + parsed.bounds.maxX) / 2;
  const centerY = (parsed.bounds.minY + parsed.bounds.maxY) / 2;
  
  const radians = (rotation * Math.PI) / 180;
  
  return parsed.pins.map(pin => {
    // Pin base position (centered)
    const baseX = pin.x - centerX;
    const baseY = pin.y - centerY;
    
    // Calculate pin endpoint offset based on orientation and length
    let offsetX = 0;
    let offsetY = 0;
    
    switch (pin.orientation) {
      case 'R': offsetX = pin.length; break;
      case 'L': offsetX = -pin.length; break;
      case 'U': offsetY = -pin.length; break;
      case 'D': offsetY = pin.length; break;
    }
    
    // Pin endpoint position (where wire should connect)
    const endX = baseX + offsetX;
    const endY = baseY + offsetY;
    
    // Apply rotation to endpoint
    const rotatedX = endX * Math.cos(radians) - endY * Math.sin(radians);
    const rotatedY = endX * Math.sin(radians) + endY * Math.cos(radians);
    
    return {
      pinNumber: pin.number,
      position: {
        x: x + rotatedX,
        y: y + rotatedY
      },
      net: undefined
    };
  });
};

export const KiCadSymbolRenderer: React.FC<KiCadSymbolRendererProps> = ({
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
  const parsed = parseKiCadSymbol(component.symbol_data);
  
  // If parsing failed, return null to trigger fallback
  if (!parsed) {
    return null;
  }
  
  // Calculate center offset to center the symbol
  const centerX = (parsed.bounds.minX + parsed.bounds.maxX) / 2;
  const centerY = (parsed.bounds.minY + parsed.bounds.maxY) / 2;
  

  // Apply mirror transformation
  const scaleX = mirror === 'horizontal' ? -scale : scale;
  const scaleY = mirror === 'vertical' ? -scale : scale;
  
  return (
    <Group x={x} y={y} rotation={rotation} scaleX={scaleX} scaleY={scaleY}>
      {/* Symbol shapes centered */}
      <Group x={-centerX} y={-centerY}>
        {parsed.shapes.map((shape, index) => (
          <React.Fragment key={index}>
            {renderShape(shape, selected)}
          </React.Fragment>
        ))}
        
        {/* Render pins */}
        {parsed.pins.map((pin, index) => {
          // Calculate pin endpoints
          let x1 = pin.x, y1 = pin.y, x2 = pin.x, y2 = pin.y;
          switch (pin.orientation) {
            case 'R': x2 += pin.length; break;
            case 'L': x2 -= pin.length; break;
            case 'U': y2 -= pin.length; break;
            case 'D': y2 += pin.length; break;
          }
          
          return (
            <Group key={`pin-${index}`}>
              {/* Pin line */}
              <Line
                points={[x1, y1, x2, y2]}
                stroke="#374151"
                strokeWidth={1.5}
              />
              {/* Pin connection point at endpoint */}
              <Circle
                x={x2}
                y={y2}
                radius={1}
                fill="#374151"
              />
            </Group>
          );
        })}
      </Group>
      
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
          x={parsed.bounds.minX - centerX - 5}
          y={parsed.bounds.minY - centerY - 5}
          width={parsed.bounds.maxX - parsed.bounds.minX + 10}
          height={parsed.bounds.maxY - parsed.bounds.minY + 10}
          stroke="#f59e0b"
          strokeWidth={1}
          dash={[3, 3]}
          fill="transparent"
        />
      )}
    </Group>
  );
};
