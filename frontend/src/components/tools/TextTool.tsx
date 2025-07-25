import React, { useState, useCallback } from 'react';
import { Text } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useCanvasStore } from '../../stores/canvasStore';
import { snapToGrid } from '../../utils/grid';

// Simple ID generation
const generateId = () => `text_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export const useTextTool = (options: { isActive: boolean; isSymbolEditor?: boolean }) => {
  const { isActive, isSymbolEditor = false } = options;
  const [currentPos, setCurrentPos] = useState<{ x: number; y: number } | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);
  
  const { gridConfig, addObject } = useCanvasStore();

  const handleMouseMove = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive) return;
    
    const stage = e.target.getStage();
    if (!stage) return;
    
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    
    const transform = stage.getAbsoluteTransform().copy();
    transform.invert();
    const pos = transform.point(pointer);
    
    const snappedPos = gridConfig.snap ? snapToGrid(pos, gridConfig.size) : pos;
    setCurrentPos(snappedPos);
  }, [isActive, gridConfig]);

  const handleMouseDown = useCallback((e: KonvaEventObject<MouseEvent>) => {
    if (!isActive || !currentPos) return;
    
    // For symbol editor, we'll use a simple text prompt
    const text = prompt('Enter text:', isSymbolEditor ? 'Label' : 'Text');
    if (!text) return;
    
    // Create text object
    const textObject = {
      id: generateId(),
      type: 'text' as const,
      x: currentPos.x,
      y: currentPos.y,
      rotation: 0,
      selected: false,
      locked: false,
      visible: true,
      properties: {
        text: text,
        fontSize: isSymbolEditor ? 12 : 14,
        fontFamily: 'Arial',
        fontStyle: 'normal',
        textColor: '#E5E5E5',
        align: 'left',
        verticalAlign: 'top',
      },
      layerId: 'default',
    };
    
    addObject(textObject);
  }, [isActive, currentPos, isSymbolEditor, addObject]);

  const renderPreview = () => {
    if (!isActive || !currentPos) return null;
    
    return (
      <Text
        x={currentPos.x}
        y={currentPos.y}
        text={isSymbolEditor ? 'Label' : 'Text'}
        fontSize={isSymbolEditor ? 12 : 14}
        fontFamily="Arial"
        fill="#0066cc"
        opacity={0.5}
      />
    );
  };

  return {
    handleMouseMove,
    handleMouseDown,
    renderPreview,
  };
};

// Renderer for existing text
export const TextRenderer: React.FC<{
  texts: any[];
  onTextSelect?: (id: string, event: KonvaEventObject<MouseEvent>) => void;
}> = ({ texts, onTextSelect }) => {
  return (
    <>
      {texts
        .filter(obj => obj.type === 'text')
        .map(text => (
          <Text
            key={text.id}
            x={text.x}
            y={text.y}
            rotation={text.rotation || 0}
            text={text.properties?.text || ''}
            fontSize={text.properties?.fontSize || 14}
            fontFamily={text.properties?.fontFamily || 'Arial'}
            fontStyle={text.properties?.fontStyle || 'normal'}
            fill={text.properties?.textColor || '#E5E5E5'}
            align={text.properties?.align || 'left'}
            verticalAlign={text.properties?.verticalAlign || 'top'}
            onClick={(e) => onTextSelect?.(text.id, e)}
            onMouseDown={(e) => onTextSelect?.(text.id, e)}
          />
        ))}
    </>
  );
};