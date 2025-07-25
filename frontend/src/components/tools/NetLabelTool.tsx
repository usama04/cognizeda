import React, { useState, useCallback } from 'react';
import { Text, Rect, Group } from 'react-konva';
import { useCanvasStore } from '../../stores/canvasStore';
import { type CanvasObject, type Point } from '../../types/canvas';
import Konva from 'konva';

interface NetLabelToolProps {
  isActive: boolean;
  onLabelComplete?: (label: string, position: Point) => void;
}

export const useNetLabelTool = ({ isActive, onLabelComplete }: NetLabelToolProps) => {
  const [previewPosition, setPreviewPosition] = useState<Point | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);
  const [labelText, setLabelText] = useState('');
  const { gridConfig, addObject } = useCanvasStore();
  
  // Snap point to grid if enabled
  const snapToGrid = useCallback((point: Point): Point => {
    if (!gridConfig.snap) return point;
    
    const gridSize = gridConfig.size;
    return {
      x: Math.round(point.x / gridSize) * gridSize,
      y: Math.round(point.y / gridSize) * gridSize,
    };
  }, [gridConfig]);

  // Complete label placement
  const completeLabel = useCallback((text: string, position: Point) => {
    if (text.trim()) {
      // Create net label object
      const labelObject: CanvasObject = {
        id: `netlabel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: 'net_label',
        layerId: 'default',
        x: position.x,
        y: position.y,
        selected: false,
        locked: false,
        visible: true,
        // Store label-specific data
        text: text.trim(),
        netName: text.trim(),
        fontSize: 12,
        fontFamily: 'Arial',
        rotation: 0,
      };
      
      addObject(labelObject);
      onLabelComplete?.(text.trim(), position);
      
      console.log('Net label placed:', text.trim(), 'at', position);
    }
    
    // Reset state
    setPreviewPosition(null);
    setIsPlacing(false);
    setLabelText('');
  }, [addObject, onLabelComplete]);

  // Handle stage click - place label
  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    // Convert screen coordinates to world coordinates
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);
    const snappedPoint = snapToGrid(worldPosition);
    
    // Set preview position and show label input
    setPreviewPosition(snappedPoint);
    setIsPlacing(true);
    
    // Show prompt for label text
    setTimeout(() => {
      const text = window.prompt('Enter net label name:');
      if (text) {
        completeLabel(text, snappedPoint);
      } else {
        // Cancel placement
        setPreviewPosition(null);
        setIsPlacing(false);
      }
    }, 100);
  }, [isActive, snapToGrid, completeLabel]);

  // Handle mouse move for preview
  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isActive || isPlacing) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointerPosition = stage.getPointerPosition();
    if (!pointerPosition) return;
    
    // Convert screen coordinates to world coordinates
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const worldPosition = transform.point(pointerPosition);
    const snappedPoint = snapToGrid(worldPosition);
    
    setPreviewPosition(snappedPoint);
  }, [isActive, isPlacing, snapToGrid]);

  // Handle key events
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isActive) return;
    
    if (e.key === 'Escape') {
      // Cancel current placement
      setPreviewPosition(null);
      setIsPlacing(false);
      setLabelText('');
    }
  }, [isActive]);

  // Clean up state when tool becomes inactive
  React.useEffect(() => {
    if (!isActive) {
      setPreviewPosition(null);
      setIsPlacing(false);
      setLabelText('');
    }
  }, [isActive]);
  
  // Set up event listeners
  React.useEffect(() => {
    if (isActive) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isActive, handleKeyDown]);

  // Render label preview
  const renderLabelPreview = () => {
    if (!isActive || !previewPosition) return null;
    
    return (
      <Group x={previewPosition.x} y={previewPosition.y} opacity={0.6}>
        {/* Background rectangle */}
        <Rect
          x={-2}
          y={-10}
          width={60}
          height={20}
          fill="white"
          stroke="#3b82f6"
          strokeWidth={1}
        />
        {/* Preview text */}
        <Text
          x={2}
          y={-8}
          text="NET_LABEL"
          fontSize={12}
          fontFamily="Arial"
          fill="#3b82f6"
        />
      </Group>
    );
  };

  return {
    handleStageClick,
    handleMouseMove,
    renderLabelPreview,
    isPlacing,
    previewPosition,
  };
};

// Net label rendering component for completed labels
interface NetLabelRendererProps {
  labels: CanvasObject[];
  onLabelSelect?: (labelId: string, event: Konva.KonvaEventObject<MouseEvent>) => void;
}

export const NetLabelRenderer: React.FC<NetLabelRendererProps> = ({ labels, onLabelSelect }) => {
  return (
    <>
      {labels
        .filter(obj => obj.type === 'net_label' && obj.visible)
        .map((label) => {
          const padding = 4;
          const width = (label.text?.length || 0) * 7 + padding * 2; // Approximate width
          const height = 20;
          
          return (
            <Group
              key={label.id}
              x={label.x}
              y={label.y}
              rotation={label.rotation || 0}
              onMouseDown={(e) => {
                e.cancelBubble = true; // Prevent event bubbling
                onLabelSelect?.(label.id, e);
              }}
            >
              {/* Background rectangle */}
              <Rect
                x={-padding}
                y={-height/2 - 2}
                width={width}
                height={height}
                fill="#111111"
                stroke={label.selected ? '#ef4444' : '#E5E5E5'}
                strokeWidth={label.selected ? 2 : 1}
              />
              {/* Label text */}
              <Text
                x={0}
                y={-height/2}
                text={label.text || ''}
                fontSize={label.fontSize || 12}
                fontFamily={label.fontFamily || 'Arial'}
                fill={label.selected ? '#ef4444' : '#FFFFFF'}
              />
              {/* Connection line to wire */}
              <Rect
                x={-2}
                y={height/2 - 2}
                width={4}
                height={4}
                fill={label.selected ? '#ef4444' : '#E5E5E5'}
              />
            </Group>
          );
        })}
    </>
  );
};
