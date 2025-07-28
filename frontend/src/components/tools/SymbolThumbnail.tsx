import React from 'react';
import { Stage, Layer, Group, Rect, Circle, Line, Path, Text } from 'react-konva';
import type { ComponentResponse } from '../../types/api';
import { parseKiCadSymbol, type SymbolShape } from '../../utils/kicadSymbolParserV3';

interface SymbolThumbnailProps {
  component: ComponentResponse;
  width?: number;
  height?: number;
  className?: string;
}

// Render a single shape from parsed symbol data (simplified for thumbnail)
const renderThumbnailShape = (shape: SymbolShape): React.ReactNode => {
  const stroke = '#6B7280'; // Gray color for thumbnails
  
  switch (shape.type) {
    case 'rectangle':
      const { start, end } = shape.data;
      return (
        <Rect
          key={`rect-${Math.random()}`}
          x={Math.min(start.x, end.x)}
          y={Math.min(start.y, end.y)}
          width={Math.abs(end.x - start.x)}
          height={Math.abs(end.y - start.y)}
          fill={shape.fill}
          stroke={stroke}
          strokeWidth={0.5}
        />
      );
      
    case 'polyline':
      const points = shape.data.points.flatMap((p: any) => [p.x, p.y]);
      return (
        <Line
          key={`line-${Math.random()}`}
          points={points}
          stroke={stroke}
          strokeWidth={0.5}
          fill="transparent"
        />
      );
      
    case 'circle':
      return (
        <Circle
          key={`circle-${Math.random()}`}
          x={shape.data.center.x}
          y={shape.data.center.y}
          radius={shape.data.radius}
          fill={shape.fill}
          stroke={stroke}
          strokeWidth={0.5}
        />
      );
      
    case 'arc':
      // Convert arc to path
      const arcStart = shape.data.start;
      const arcMid = shape.data.mid;
      const arcEnd = shape.data.end;
      const path = `M ${arcStart.x},${arcStart.y} Q ${arcMid.x},${arcMid.y} ${arcEnd.x},${arcEnd.y}`;
      return (
        <Path
          key={`arc-${Math.random()}`}
          data={path}
          stroke={stroke}
          strokeWidth={0.5}
          fill="transparent"
        />
      );
      
    case 'text':
      return (
        <Text
          key={`text-${Math.random()}`}
          x={shape.data.x}
          y={shape.data.y}
          text={shape.data.text}
          fontSize={Math.max(6, (shape.data.fontSize || 12) * 0.4)} // Scale down text
          rotation={shape.data.angle || 0}
          fill={stroke}
          fontFamily="Arial"
        />
      );
      
    default:
      return null;
  }
};

export const SymbolThumbnail: React.FC<SymbolThumbnailProps> = ({
  component,
  width = 96,
  height = 96,
  className = ''
}) => {
  const parsed = parseKiCadSymbol(component.symbol_data);
  
  // If parsing failed, return null (will show fallback icon)
  if (!parsed) {
    return null;
  }
  
  // Calculate bounds and scaling
  const symbolWidth = parsed.bounds.maxX - parsed.bounds.minX;
  const symbolHeight = parsed.bounds.maxY - parsed.bounds.minY;
  
  // Add padding
  const padding = 8;
  const availableWidth = width - padding * 2;
  const availableHeight = height - padding * 2;
  
  // Calculate scale to fit within available space
  const scaleX = symbolWidth > 0 ? availableWidth / symbolWidth : 1;
  const scaleY = symbolHeight > 0 ? availableHeight / symbolHeight : 1;
  const scale = Math.min(scaleX, scaleY, 1.5); // Cap at 1.5x max
  
  // Calculate center positions
  const centerX = width / 2;
  const centerY = height / 2;
  const symbolCenterX = (parsed.bounds.minX + parsed.bounds.maxX) / 2;
  const symbolCenterY = (parsed.bounds.minY + parsed.bounds.maxY) / 2;
  
  return (
    <div className={className}>
      <Stage width={width} height={height}>
        <Layer>
          <Group 
            x={centerX} 
            y={centerY} 
            scaleX={scale} 
            scaleY={scale}
            offsetX={symbolCenterX}
            offsetY={symbolCenterY}
          >
            {/* Render all shapes */}
            {parsed.shapes.map((shape, index) => (
              <React.Fragment key={index}>
                {renderThumbnailShape(shape)}
              </React.Fragment>
            ))}
            
            {/* Render pins (simplified) */}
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
                <Line
                  key={`pin-${index}`}
                  points={[x1, y1, x2, y2]}
                  stroke="#374151"
                  strokeWidth={0.3}
                />
              );
            })}
          </Group>
        </Layer>
      </Stage>
    </div>
  );
};