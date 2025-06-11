import React, { useState, useCallback } from 'react';
import { Line, Circle } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import { type CanvasObject, type Point } from '../../types/canvas';
import { getComponentPins } from './ComponentSymbols';
import Konva from 'konva';

interface WireToolProps {
  isActive: boolean;
  onWireComplete?: (points: Point[]) => void;
}

export const useWireTool = ({ isActive, onWireComplete }: WireToolProps) => {
  const [currentWire, setCurrentWire] = useState<Point[]>([]);
  const [previewPoint, setPreviewPoint] = useState<Point | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [nearbyPin, setNearbyPin] = useState<{position: Point, componentId: string, pinNumber: string} | null>(null);
  const { gridConfig, addObject, objects } = useCanvasStore();
  
  // Pin snapping configuration
  const PIN_SNAP_DISTANCE = 20; // Distance in pixels for pin snapping (increased for better UX)

  // Snap point to grid if enabled
  const snapToGrid = useCallback((point: Point): Point => {
    if (!gridConfig.snap) return point;
    
    const gridSize = gridConfig.size;
    return {
      x: Math.round(point.x / gridSize) * gridSize,
      y: Math.round(point.y / gridSize) * gridSize,
    };
  }, [gridConfig]);
  
  // Snap point to nearby component pins
  const snapToPin = useCallback((point: Point): Point => {
    // Get all component pins from placed components
    const allPins: Array<{position: Point, componentId: string, pinNumber: string}> = [];
    
    objects
      .filter(obj => obj.type === 'component' && obj.visible)
      .forEach(component => {
        // For components without full componentData, use simplified pin calculation
        const value = component.value || '';
        const reference = component.reference || '';
        const rotation = component.rotation || 0;
        const x = component.x;
        const y = component.y;
        
        // Log component details for debugging
        console.log(`Component ${reference}: value='${value}', has componentData=${!!component.componentData}`);
        
        // Default pin positions for common components
        // This should match the backend's pin calculation logic
        if (reference.startsWith('R') || value.toUpperCase() === 'R' ||
            reference.startsWith('C') || value.toUpperCase() === 'C') {
          // Resistor/Capacitor - 30 pixels total span
          const pinSpacing = 30; // pixels (~7.62mm at 0.254mm/pixel)
          
          if (rotation === 0 || rotation === 180) {
            // Vertical orientation
            allPins.push({
              position: { x, y: y - pinSpacing/2 },
              componentId: component.id,
              pinNumber: '1'
            });
            allPins.push({
              position: { x, y: y + pinSpacing/2 },
              componentId: component.id,
              pinNumber: '2'
            });
          } else {
            // Horizontal orientation
            allPins.push({
              position: { x: x - pinSpacing/2, y },
              componentId: component.id,
              pinNumber: '1'
            });
            allPins.push({
              position: { x: x + pinSpacing/2, y },
              componentId: component.id,
              pinNumber: '2'
            });
          }
        } else if (reference.includes('GND') || value.includes('GND')) {
          // GND symbol - pin at center
          allPins.push({
            position: { x, y },
            componentId: component.id,
            pinNumber: '1'
          });
        } else if (reference.includes('PWR') || value === '5V' || 
                   reference.includes('VCC') || reference.includes('VDD')) {
          // Power symbols - pin at center
          allPins.push({
            position: { x, y },
            componentId: component.id,
            pinNumber: '1'
          });
        } else if (component.componentData) {
          // Use detailed pin calculation if available
          const pins = getComponentPins(
            component.componentData,
            component.x,
            component.y,
            component.rotation || 0
          );
          
          pins.forEach(pin => {
            allPins.push({
              position: pin.position,
              componentId: component.id,
              pinNumber: pin.pinNumber
            });
          });
        } else {
          // Generic two-pin component
          const pinSpacing = 30; // Same as resistors
          
          if (rotation === 0 || rotation === 180) {
            allPins.push({
              position: { x, y: y - pinSpacing/2 },
              componentId: component.id,
              pinNumber: '1'
            });
            allPins.push({
              position: { x, y: y + pinSpacing/2 },
              componentId: component.id,
              pinNumber: '2'
            });
          } else {
            allPins.push({
              position: { x: x - pinSpacing/2, y },
              componentId: component.id,
              pinNumber: '1'
            });
            allPins.push({
              position: { x: x + pinSpacing/2, y },
              componentId: component.id,
              pinNumber: '2'
            });
          }
        }
      });
    
    // Also add net labels as connection points
    objects
      .filter(obj => obj.type === 'net_label' && obj.visible)
      .forEach(label => {
        allPins.push({
          position: { x: label.x, y: label.y },
          componentId: label.id,
          pinNumber: 'label'
        });
      });
    
    // Find the closest pin within snap distance
    let closestPin = null;
    let minDistance = PIN_SNAP_DISTANCE;
    
    for (const pin of allPins) {
      const distance = Math.sqrt(
        Math.pow(point.x - pin.position.x, 2) + 
        Math.pow(point.y - pin.position.y, 2)
      );
      
      if (distance < minDistance) {
        minDistance = distance;
        closestPin = pin;
      }
    }
    
    // Update nearby pin state for visual feedback
    setNearbyPin(closestPin);
    
    if (closestPin) {
      console.log(`Snapping to pin ${closestPin.pinNumber} on component ${closestPin.componentId}`);
      return closestPin.position;
    }
    
    return point;
  }, [objects, PIN_SNAP_DISTANCE]);
  
  // Combined snapping function - first try pin snap, then grid snap
  const snapPoint = useCallback((point: Point): Point => {
    const pinSnappedPoint = snapToPin(point);
    if (pinSnappedPoint !== point) {
      // Pin snapping took precedence
      return pinSnappedPoint;
    }
    // Fall back to grid snapping
    return snapToGrid(point);
  }, [snapToPin, snapToGrid]);

  // Complete wire drawing - moved before handleStageClick to fix dependency issue
  const completeWire = useCallback((points: Point[]) => {
    if (points.length >= 2) {
      // Create wire object with full path
      const wireObject: CanvasObject = {
        id: `wire_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: 'wire',
        layerId: 'default',
        x: points[0].x,
        y: points[0].y,
        selected: false,
        locked: false,
        visible: true,
        // Store wire-specific data
        points: points,
        netName: '',
        width: 2,
        color: '#374151',
      };
      
      addObject(wireObject);
      onWireComplete?.(points);
      
      console.log('Wire completed with', points.length, 'points');
    }
    
    // Reset state
    setCurrentWire([]);
    setPreviewPoint(null);
    setIsDrawing(false);
  }, [addObject, onWireComplete]);

  // Handle mouse down - start wire or add point
  const handleStageMouseDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    // Convert screen coordinates to world coordinates
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);
    const snappedPoint = snapPoint(worldPosition);
    
    if (!isDrawing) {
      // Start new wire
      setCurrentWire([snappedPoint]);
      setIsDrawing(true);
    } else {
      // Add point to current wire
      setCurrentWire(prev => [...prev, snappedPoint]);
    }
  }, [isActive, isDrawing, snapPoint]);
  
  // Handle mouse up - not used for wire tool
  const handleStageMouseUp = useCallback(() => {
    // Wire tool doesn't use mouse up for anything
  }, []);
  
  // Handle double click - complete wire
  const handleStageDoubleClick = useCallback(() => {
    if (!isActive || !isDrawing) return;
    completeWire(currentWire);
  }, [isActive, isDrawing, currentWire, completeWire]);
  
  // Legacy click handler for compatibility
  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    // Same as mouse down for wire tool
    handleStageMouseDown(e);
  }, [handleStageMouseDown]);

  // Handle mouse move for preview
  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    // Convert screen coordinates to world coordinates
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);
    const snappedPoint = snapPoint(worldPosition);
    
    // Update preview point for real-time feedback
    if (isDrawing && currentWire.length > 0) {
      setPreviewPoint(snappedPoint);
    }
  }, [isActive, isDrawing, currentWire.length, snapPoint]);

  // Handle key events
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    if (e.key === 'Escape') {
      // Cancel current wire
      setCurrentWire([]);
      setPreviewPoint(null);
      setIsDrawing(false);
    } else if (e.key === 'Enter' && isDrawing && currentWire.length >= 2) {
      // Complete current wire
      completeWire(currentWire);
    }
  }, [isActive, isDrawing, currentWire, completeWire]);

  // Clean up state when tool becomes inactive
  React.useEffect(() => {
    if (!isActive) {
      setCurrentWire([]);
      setPreviewPoint(null);
      setIsDrawing(false);
      setNearbyPin(null);
    }
  }, [isActive]);
  
  // Set up event listeners
  React.useEffect(() => {
    if (isActive) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isActive, handleKeyDown]);

  // Render wire preview
  const renderWirePreview = () => {
    if (!isActive || currentWire.length === 0) return null;
    
    // Combine current wire points with preview point for display
    const displayPoints = previewPoint ? [...currentWire, previewPoint] : currentWire;
    
    return (
      <>
        {/* Wire line preview */}
        {displayPoints.length > 1 && (
          <Line
            points={displayPoints.flatMap(p => [p.x, p.y])}
            stroke="#3b82f6"
            strokeWidth={2}
            dash={[5, 5]}
            opacity={0.7}
          />
        )}
        
        {/* Junction points */}
        {currentWire.map((point, index) => (
          <Circle
            key={`current-${index}`}
            x={point.x}
            y={point.y}
            radius={3}
            fill="#3b82f6"
            stroke="#1d4ed8"
            strokeWidth={1}
          />
        ))}
        
        {/* Preview point */}
        {previewPoint && (
          <Circle
            key="preview"
            x={previewPoint.x}
            y={previewPoint.y}
            radius={3}
            fill="#3b82f6"
            stroke="#1d4ed8"
            strokeWidth={1}
            opacity={0.7}
          />
        )}
        
        {/* Pin snap indicator */}
        {nearbyPin && (
          <Circle
            key="pin-snap"
            x={nearbyPin.position.x}
            y={nearbyPin.position.y}
            radius={8}
            fill="transparent"
            stroke="#10b981"
            strokeWidth={2}
            opacity={0.8}
          />
        )}
      </>
    );
  };

  return {
    handleStageClick,
    handleStageMouseDown,
    handleStageMouseUp,
    handleStageDoubleClick,
    handleMouseMove,
    renderWirePreview,
    isDrawing,
    currentWire,
    previewPoint,
  };
};

// Wire rendering component for completed wires
interface WireRendererProps {
  wires: CanvasObject[];
  onWireSelect?: (wireId: string, event: Konva.KonvaEventObject<MouseEvent>) => void;
}

export const WireRenderer: React.FC<WireRendererProps> = ({ wires, onWireSelect }) => {
  return (
    <>
      {wires
        .filter(obj => obj.type === 'wire' && obj.visible)
        .map((wire) => {
          const points = wire.points || [{ x: wire.x, y: wire.y }, { x: wire.x + 50, y: wire.y }];
          const flatPoints = points.flatMap(p => [p.x, p.y]);
          
          return (
            <React.Fragment key={wire.id}>
              {/* Wire line */}
              <Line
                name={wire.id}
                points={flatPoints}
                stroke={wire.selected ? '#ef4444' : (wire.color || '#374151')}
                strokeWidth={wire.selected ? 3 : (wire.width || 2)}
                onMouseDown={(e) => {
                  e.cancelBubble = true; // Prevent event bubbling
                  onWireSelect?.(wire.id, e);
                }}
              />
              
              {/* Junction points at each endpoint and corner */}
              {points.map((point, index) => (
                <Circle
                  key={`${wire.id}-junction-${index}`}
                  x={point.x}
                  y={point.y}
                  radius={2}
                  fill={wire.selected ? '#ef4444' : '#374151'}
                  onMouseDown={(e) => {
                    e.cancelBubble = true; // Prevent event bubbling
                    onWireSelect?.(wire.id, e);
                  }}
                />
              ))}
            </React.Fragment>
          );
        })}
    </>
  );
};
