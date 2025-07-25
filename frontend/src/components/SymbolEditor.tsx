import React, { useState, useEffect, useCallback } from 'react';
import { componentApi, symbolApi } from '../api/services';
import type { ProjectResponse, ComponentResponse } from '../types/api';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './toolbar/Toolbar';
import { PropertiesPanel } from './panels/PropertiesPanel';
import { useCanvasStore } from '../stores/canvasStore';
import { ArrowLeft, Save } from 'lucide-react';
import { AIAssistantPanel } from './panels/AIAssistantPanel';
import { parseKicadFormatToCanvasObjects } from '../utils/kicad';

export interface SymbolEditorProps {
  project: ProjectResponse;
  symbol: ComponentResponse;
  onBackToProject: () => void;
  onRefresh: () => void;
}

export const SymbolEditor: React.FC<SymbolEditorProps> = ({ 
  project,
  symbol,
  onBackToProject,
  onRefresh
}) => {
  const { objects, setObjects, selectedObjects, updateObject, deleteObject, addObject } = useCanvasStore();
  
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentSymbol, setCurrentSymbol] = useState<ComponentResponse>(symbol);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);

  const canvasContainerRef = useCallback((node: HTMLDivElement) => {
    if (node !== null) {
      setWidth(node.getBoundingClientRect().width);
      setHeight(node.getBoundingClientRect().height);
    }
  }, []);

  useEffect(() => {
    setCurrentSymbol(symbol);
    const loadSymbol = async () => {
      setLoading(true);
      try {
        const component = await componentApi.getById(symbol.id);
        if (component.symbol_data && typeof component.symbol_data === 'string') {
          const apiResponse = await symbolApi.parseKicadToCanvas(component.symbol_data);
          
          if (apiResponse.success && apiResponse.kicad_format) {
            const canvasObjects = parseKicadFormatToCanvasObjects(apiResponse.kicad_format);
            setObjects(canvasObjects);
          } else {
            console.error('API response for symbol parsing is not in the expected format:', apiResponse);
            setObjects([]);
          }
        } else {
          setObjects([]);
        }
      } catch (error: any) {
        console.error('Failed to load symbol data:', error);
        alert(`Failed to load symbol: ${error.message}`);
        setObjects([]);
      } finally {
        setLoading(false);
      }
    };
    loadSymbol();
  }, [symbol.id, setObjects]);

  const handleSave = async () => {
    if (!currentSymbol || !project) return;
    
    setIsSaving(true);
    try {
      const canvasData = {
        objects: objects,
        symbol_name: currentSymbol.symbol_name,
        reference: currentSymbol.reference_prefix,
        value: currentSymbol.name
      };
      
      const result = await symbolApi.parseCanvasToKicad(canvasData);
      
      if (result.success && result.symbol_content) {
        await symbolApi.saveToS3({
          component_id: currentSymbol.id,
          project_id: project.id,
          symbol_content: result.symbol_content,
          symbol_name: currentSymbol.symbol_name
        });
        const updatedSymbol = await componentApi.getById(currentSymbol.id);
        setCurrentSymbol(updatedSymbol);
        onRefresh();
      } else {
        throw new Error('Failed to generate KiCad symbol');
      }
    } catch (error: any) {
      console.error('Failed to save symbol:', error);
      alert(`Failed to save symbol: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const selectedObject = objects.find(o => o.id === selectedObjects[0]);

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
      <div className="flex-shrink-0 h-12 bg-panel border-b border-border-primary flex items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <button onClick={onBackToProject} className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Project
              </button>
          <span className="font-semibold">{currentSymbol.name}</span>
              </div>
        <div className="flex items-center gap-2">
          <button onClick={handleSave} disabled={isSaving} className="px-3 py-1 text-sm font-semibold text-white bg-primary rounded-md hover:bg-primary/90 disabled:opacity-50">
            <Save className="w-3 h-3" />
            <span>{isSaving ? 'Saving...' : 'Save'}</span>
                  </button>
        </div>
      </div>
      
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col overflow-hidden">
          <Toolbar onAddComponent={() => { /* Not used in symbol editor */ }} isSymbolEditor={true} />
          <div ref={canvasContainerRef} className="flex-1 w-full h-full relative overflow-hidden canvas-background">
            {width > 0 && height > 0 && !loading &&
          <Canvas 
                width={width} 
                height={height} 
            isSymbolEditor={true}
                hasActiveSymbol={!!currentSymbol}
            currentSymbol={currentSymbol}
              />
            }
      </div>
        </div>
      </div>
    </div>
  );
};