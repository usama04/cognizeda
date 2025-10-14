import React, { useState, useRef, useEffect } from 'react';
import { Stage, Layer, Rect, Line, Text, Circle, Group } from 'react-konva';

interface CanvasData {
  objects: any[];
  metadata?: {
    title?: string;
    page_size?: string;
  };
}

interface SchematicWidgetProps {
  canvasData: CanvasData;
}

export const SchematicWidget: React.FC<SchematicWidgetProps> = ({ canvasData }) => {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  // Update dimensions on mount and resize
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
      }
    };
    
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const handleWheel = (e: any) => {
    e.evt.preventDefault();
    const scaleBy = 1.1;
    const stage = e.target.getStage();
    const oldScale = zoom;
    const pointer = stage.getPointerPosition();
    
    const newScale = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    
    // Limit zoom range
    if (newScale < 0.1 || newScale > 5) return;
    
    setZoom(newScale);
    
    // Adjust offset to zoom towards pointer
    const mousePointTo = {
      x: (pointer.x - offset.x) / oldScale,
      y: (pointer.y - offset.y) / oldScale,
    };
    
    setOffset({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const handleMouseDown = (e: any) => {
    if (e.evt.button === 1 || e.evt.button === 2 || e.evt.ctrlKey) {
      setIsPanning(true);
      setLastPos({ x: e.evt.clientX, y: e.evt.clientY });
    }
  };

  const handleMouseMove = (e: any) => {
    if (isPanning) {
      const dx = e.evt.clientX - lastPos.x;
      const dy = e.evt.clientY - lastPos.y;
      setOffset({ x: offset.x + dx, y: offset.y + dy });
      setLastPos({ x: e.evt.clientX, y: e.evt.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  const renderComponent = (comp: any) => {
    // Simple component rendering - just show as rectangle with label
    return (
      <Group key={comp.id} x={comp.x} y={comp.y} rotation={comp.rotation || 0}>
        <Rect
          width={40}
          height={20}
          fill="transparent"
          stroke="#4A9EFF"
          strokeWidth={2}
          offsetX={20}
          offsetY={10}
        />
        <Text
          text={comp.reference || 'U?'}
          fontSize={10}
          fill="#E5E5E5"
          y={-20}
          offsetX={15}
        />
        <Text
          text={comp.value || ''}
          fontSize={8}
          fill="#888"
          y={15}
          offsetX={15}
        />
      </Group>
    );
  };

  const renderWire = (wire: any) => {
    const points = wire.points?.flatMap((p: any) => [p.x, p.y]) || [];
    return (
      <Line
        key={wire.id}
        points={points}
        stroke="#00FF00"
        strokeWidth={2}
        lineCap="round"
        lineJoin="round"
      />
    );
  };

  const renderNetLabel = (label: any) => {
    return (
      <Group key={label.id} x={label.x} y={label.y}>
        <Rect
          width={60}
          height={16}
          fill="#1a1a1a"
          stroke="#4A9EFF"
          strokeWidth={1}
          offsetY={8}
        />
        <Text
          text={label.text || ''}
          fontSize={10}
          fill="#4A9EFF"
          x={4}
          offsetY={4}
        />
      </Group>
    );
  };

  const renderObject = (obj: any) => {
    switch (obj.type) {
      case 'component':
        return renderComponent(obj);
      case 'wire':
        return renderWire(obj);
      case 'net_label':
        return renderNetLabel(obj);
      default:
        return null;
    }
  };

  const objects = canvasData?.objects || [];
  const title = canvasData?.metadata?.title || 'Schematic';
  const componentCount = objects.filter(o => o.type === 'component').length;

  return (
    <div className="widget-container">
      <div className="widget-header">
        <div className="widget-title">{title}</div>
        <div className="widget-actions">
          <button className="widget-button" onClick={() => setZoom(1)}>
            Reset Zoom
          </button>
          <button className="widget-button" onClick={() => setOffset({ x: 0, y: 0 })}>
            Reset Pan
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
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onContextMenu={(e) => e.evt.preventDefault()}
        >
          <Layer>
            {/* Background */}
            <Rect
              x={-10000}
              y={-10000}
              width={20000}
              height={20000}
              fill="#0A0A0A"
            />
            
            {/* Simple grid */}
            {Array.from({ length: 40 }).map((_, i) => (
              <React.Fragment key={`grid-${i}`}>
                <Line
                  points={[-5000, i * 50 - 1000, 5000, i * 50 - 1000]}
                  stroke="#222"
                  strokeWidth={1}
                />
                <Line
                  points={[i * 50 - 1000, -5000, i * 50 - 1000, 5000]}
                  stroke="#222"
                  strokeWidth={1}
                />
              </React.Fragment>
            ))}
            
            {/* Render circuit objects */}
            {objects.map(obj => renderObject(obj))}
          </Layer>
        </Stage>
        
        {/* Component info overlay */}
        <div className="component-info">
          {componentCount} components | {objects.filter(o => o.type === 'wire').length} wires
        </div>
      </div>
    </div>
  );
};

