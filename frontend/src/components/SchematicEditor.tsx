import { useState, useEffect, useCallback } from 'react';
import { componentApi, schematicApi } from '../api/services';
import type { ComponentResponse, ProjectResponse, SchematicResponse } from '../types/api';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './toolbar/Toolbar';
import { PropertiesPanel } from './panels/PropertiesPanel';
import { AIAssistantPanel } from './panels/AIAssistantPanel';
import { ComponentLibraryModal } from './modals/ComponentLibraryModal';
import { useCanvasStore } from '../stores/canvasStore';
import { ArrowLeft, Zap, Save } from 'lucide-react';
import { CanvasMode } from '../types/canvas';

export interface SchematicEditorProps {
  project: ProjectResponse;
  schematic: SchematicResponse;
  onBackToProject: () => void;
  onSymbolOpen: (symbol: ComponentResponse) => void;
}

export const SchematicEditor: React.FC<SchematicEditorProps> = ({ 
  project,
  schematic,
  onBackToProject,
  onSymbolOpen
}) => {
  const { 
    selectedObjects, 
    objects,
    setObjects,
    deleteObject,
    updateObject, 
    duplicateObject,
    selectedComponentDetails,
    setSelectedComponent,
    setSelectedComponentDetails,
  } = useCanvasStore();
  
  const [isComponentModalOpen, setIsComponentModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);

  const canvasContainerRef = useCallback((node: HTMLDivElement) => {
    if (node !== null) {
      setWidth(node.getBoundingClientRect().width);
      setHeight(node.getBoundingClientRect().height);
    }
  }, []);

  useEffect(() => {
    const loadSchematicData = async () => {
      try {
        const data = await schematicApi.getById(schematic.id);
        if (data.cached_data?.objects) {
          // Normalize incoming objects so they render even if some optional fields are missing
          const normalized = (data.cached_data.objects as any[]).map((obj: any) => {
            const type = obj.type === 'net' ? 'wire' : obj.type; // backward-compat for "net"
            return {
              layerId: obj.layerId ?? 'default',
              selected: !!obj.selected,
              locked: !!obj.locked,
              visible: obj.visible !== false, // default to visible
              ...obj,
              type,
            };
          });
          setObjects(normalized);
        } else {
          setObjects([]);
        }
      } catch (error) {
        console.error('Failed to load schematic data:', error);
        setObjects([]);
      }
    };
    loadSchematicData();
  }, [schematic.id, setObjects]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await schematicApi.updateFromCanvas(schematic.id, { objects });
    } catch (error) {
      console.error('Failed to save schematic:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleComponentSelect = (component: ComponentResponse) => {
    setSelectedComponent(component);
    useCanvasStore.getState().setMode(CanvasMode.COMPONENT);
    setIsComponentModalOpen(false);
  };

  const handleDeleteObject = (objectId: string) => {
    deleteObject(objectId);
  };

  const handleDuplicateObject = (objectId: string) => {
    duplicateObject(objectId);
  };

  useEffect(() => {
    if (selectedObjects.length === 1) {
      const selectedId = selectedObjects[0];
      const obj = objects.find(o => o.id === selectedId);
      if (obj?.type === 'component' && obj.componentId) {
        componentApi.getById(obj.componentId).then(details => {
          setSelectedComponentDetails(details);
        });
      } else {
        setSelectedComponentDetails(null);
      }
    } else {
      setSelectedComponentDetails(null);
    }
  }, [selectedObjects, objects, setSelectedComponentDetails]);

  const selectedObject = objects.find(o => o.id === selectedObjects[0]);

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
       <div className="flex-shrink-0 h-12 bg-panel border-b border-border-primary flex items-center justify-between px-4">
            <div className="flex items-center gap-4">
                <button onClick={onBackToProject} className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors">
                    <ArrowLeft className="w-4 h-4" />
                    Back to Project
              </button>
                <span className="font-semibold">{schematic.name}</span>
            </div>
            <div className="flex items-center gap-2">
                <button
                  onClick={() => selectedComponentDetails && onSymbolOpen(selectedComponentDetails)} 
                  disabled={!selectedComponentDetails}
                  className="px-2 py-1 text-sm flex items-center gap-1.5 bg-yellow-800/50 text-yellow-300 rounded-md hover:bg-yellow-800/80 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Zap className="w-3 h-3" /> Symbol Editor
                </button>
                <button onClick={handleSave} disabled={isSaving} className="px-3 py-1 text-sm font-semibold text-white bg-primary rounded-md hover:bg-primary/90 disabled:opacity-50">
                    <Save className="w-3 h-3" />
                    <span>{isSaving ? 'Saving...' : 'Save'}</span>
                  </button>
          </div>
        </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col overflow-hidden">
          <Toolbar onAddComponent={() => setIsComponentModalOpen(true)} />
          <div ref={canvasContainerRef} className="flex-1 w-full h-full relative overflow-hidden canvas-background">
            {width > 0 && height > 0 && 
          <Canvas 
                width={width} 
                height={height} 
            project={project}
                currentSchematic={schematic}
                hasActiveSchematic={!!schematic}
                selectedComponent={useCanvasStore.getState().selectedComponent}
          />
            }
        </div>
        </div>
      </div>

      {isComponentModalOpen && (
      <ComponentLibraryModal
          isOpen={isComponentModalOpen}
          onClose={() => setIsComponentModalOpen(false)}
        onComponentSelect={handleComponentSelect}
      />
      )}
    </div>
  );
}; 