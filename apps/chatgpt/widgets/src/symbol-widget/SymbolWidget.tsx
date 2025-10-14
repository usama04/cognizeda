import React, { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Rect, Line, Text, Circle, Group } from 'react-konva';

interface SymbolData {
  units: any[];
  properties?: {
    Reference?: string;
    Value?: string;
  };
}

interface SymbolWidgetProps {
  canvasData: SymbolData;
}

export const SymbolWidget: React.FC<SymbolWidgetProps> = ({ canvasData }) => {
  const [zoom, setZoom] = useState(3);
  const [offset, setOffset] = useState({ x: 400, y: 300 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
        // Center the offset
        setOffset({
          x: containerRef.current.clientWidth / 2,
          y: containerRef.current.clientHeight / 2
        });
      }
    };
    
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const renderShape = (shape: any, index: number) => {
    if (shape.type === 'rectangle') {
      return (
        <Rect
          key={`shape-${index}`}
          x={shape.start[0]}
          y={shape.start[1]}
          width={shape.end[0] - shape.start[0]}
          height={shape.end[1] - shape.start[1]}
          fill={shape.fill?.type === 'background' ? '#1a1a1a' : 'transparent'}
          stroke="#E5E5E5"
          strokeWidth={(shape.stroke?.width || 0.254) * 2}
        />
      );
    } else if (shape.type === 'circle') {
      return (
        <Circle
          key={`shape-${index}`}
          x={shape.center[0]}
          y={shape.center[1]}
          radius={shape.radius}
          fill={shape.fill?.type === 'background' ? '#1a1a1a' : 'transparent'}
          stroke="#E5E5E5"
          strokeWidth={(shape.stroke?.width || 0.254) * 2}
        />
      );
    } else if (shape.type === 'polyline') {
      const points = shape.points?.flatMap((p: any) => [p[0], p[1]]) || [];
      return (
        <Line
          key={`shape-${index}`}
          points={points}
          stroke="#E5E5E5"
          strokeWidth={(shape.stroke?.width || 0.254) * 2}
        />
      );
    }
    return null;
  };

  const renderPin = (pin: any, index: number) => {
    const x = pin.position[0];
    const y = pin.position[1];
    const angle = pin.angle || 0;
    const length = pin.length || 2.54;
    
    // Calculate pin line endpoint based on angle
    const rad = (angle * Math.PI) / 180;
    const endX = x + length * Math.cos(rad);
    const endY = y + length * Math.sin(rad);
    
    return (
      <Group key={`pin-${index}`}>
        <Line
          points={[x, y, endX, endY]}
          stroke="#4A9EFF"
          strokeWidth={2}
        />
        <Circle
          x={endX}
          y={endY}
          radius={0.5}
          fill="#4A9EFF"
        />
        <Text
          text={`${pin.number}: ${pin.name || '~'}`}
          fontSize={2.5}
          fill="#AAA"
          x={endX + 1}
          y={endY - 1}
        />
      </Group>
    );
  };

  const units = canvasData?.units || [];
  const properties = canvasData?.properties || {};
  const pinCount = units.reduce((sum, unit) => sum + (unit.pins?.length || 0), 0);

  return (
    <div className="widget-container">
      <div className="widget-header">
        <div className="widget-title">
          {properties.Value || 'Symbol'} ({properties.Reference || 'U'})
        </div>
        <div className="widget-actions">
          <button className="widget-button" onClick={() => setZoom(3)}>
            Reset Zoom
          </button>
        </div>
      </div>
      <div className="canvas-container" ref={containerRef}>
        <Stage
          width={dimensions.width}
          height={dimensions.height}
          scaleX={zoom}
          scaleY={zoom}
          x={offset.x}
          y={offset.y}
        >
          <Layer>
            {/* Background */}
            <Rect
              x={-200}
              y={-200}
              width={400}
              height={400}
              fill="#0A0A0A"
            />
            
            {/* Origin marker */}
            <Line points={[-50, 0, 50, 0]} stroke="#444" strokeWidth={0.3} dash={[2, 2]} />
            <Line points={[0, -50, 0, 50]} stroke="#444" strokeWidth={0.3} dash={[2, 2]} />
            
            {/* Render symbol units */}
            {units.map((unit, unitIndex) => (
              <Group key={`unit-${unitIndex}`}>
                {/* Shapes */}
                {unit.shapes?.map((shape: any, shapeIndex: number) => 
                  renderShape(shape, shapeIndex)
                )}
                
                {/* Pins */}
                {unit.pins?.map((pin: any, pinIndex: number) => 
                  renderPin(pin, pinIndex)
                )}
              </Group>
            ))}
          </Layer>
        </Stage>
        
        <div className="component-info">
          {units.length} unit(s) | {pinCount} pins
        </div>
      </div>
    </div>
  );
};
