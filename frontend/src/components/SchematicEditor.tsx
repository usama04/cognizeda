import React, { useEffect, useState } from 'react';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './toolbar/Toolbar';
import { ProjectNavigationPanel } from './panels/ProjectNavigationPanel';
import { PropertiesPanel } from './panels/PropertiesPanel';
import { ComponentLibraryModal } from './modals/ComponentLibraryModal';
import { CreateSchematicModal } from './modals/CreateSchematicModal';
import { ComponentPropertiesModal } from './modals/ComponentPropertiesModal';
import type { ComponentResponse, ProjectResponse, SchematicResponse } from '../types/api';
import { useCanvasStore } from '../stores/canvasStore';
import { CanvasMode, type CanvasObject } from '../types/canvas';
import { ArrowLeft, Save, Download, Zap } from 'lucide-react';
import { useAutosave } from '../hooks/useAutosave';
import { schematicApi } from '../api/services';

interface SchematicEditorProps {
  project?: ProjectResponse;
  onBackToDashboard?: () => void;
  onSwitchToSymbolEditor?: () => void;
}

export const SchematicEditor: React.FC<SchematicEditorProps> = ({ project, onBackToDashboard, onSwitchToSymbolEditor }) => {
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [selectedComponent, setSelectedComponent] = useState<ComponentResponse | null>(null);
  const [currentSchematic, setCurrentSchematic] = useState<SchematicResponse | null>(null);
  const [showComponentLibrary, setShowComponentLibrary] = useState(false);
  const [showCreateSchematic, setShowCreateSchematic] = useState(false);
  const [refreshProjectNav, setRefreshProjectNav] = useState(0);
  const [editingComponent, setEditingComponent] = useState<CanvasObject | null>(null);
  const [showComponentProperties, setShowComponentProperties] = useState(false);
  
  // Get selected objects from canvas store
  const { selectedObjects, objects, mode, setMode } = useCanvasStore();
  
  // Get the first selected object for properties panel
  const selectedObject = selectedObjects.length > 0 
    ? objects.find(obj => obj.id === selectedObjects[0]) || null
    : null;

  // Setup autosave functionality
  const { saveNow, isSaving } = useAutosave({
    currentSchematic,
    project,
    enabled: true,
    delayMs: 5000 // 5 second delay
  });

  const handleDownload = async () => {
    if (!currentSchematic) return;
    
    try {
      const downloadUrl = await schematicApi.download(currentSchematic.id);
      window.open(downloadUrl, '_blank');
    } catch (error) {
      console.error('Failed to download schematic:', error);
    }
  };

  useEffect(() => {
    const updateDimensions = () => {
      const container = document.getElementById('canvas-container');
      if (container) {
        setDimensions({
          width: container.clientWidth,
          height: container.clientHeight,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Reset drawing mode when no schematic is active
  useEffect(() => {
    const drawingModes = [CanvasMode.WIRE, CanvasMode.COMPONENT, CanvasMode.TEXT, CanvasMode.MEASURE, CanvasMode.NET_LABEL];
    if (!currentSchematic && drawingModes.includes(mode)) {
      setMode(CanvasMode.SELECT);
    }
  }, [currentSchematic, mode, setMode]);

  const handleComponentSelect = (component: ComponentResponse) => {
    setSelectedComponent(component);
    setShowComponentLibrary(false); // Close modal after selection
    console.log('Selected component:', component);
    // TODO: Implement component placement on canvas
  };

  const handlePropertyChange = (property: string, value: any) => {
    console.log('Property change:', property, value);
    // TODO: Implement property updates
  };

  const handleCreateNewSchematic = () => {
    if (project) {
      setShowCreateSchematic(true);
    } else {
      console.log('No project available for schematic creation');
    }
  };

  const handleSchematicCreated = (schematic: SchematicResponse) => {
    console.log('Schematic created:', schematic);
    setCurrentSchematic(schematic);
    setRefreshProjectNav(prev => prev + 1); // Trigger refresh
    // TODO: Load schematic data into canvas
  };

  const handleOpenSchematic = (schematic: SchematicResponse) => {
    setCurrentSchematic(schematic);
    console.log('Opening schematic:', schematic);
    // TODO: Load schematic data into canvas
  };

  const handleComponentDoubleClick = (componentId: string) => {
    const component = objects.find(obj => obj.id === componentId);
    if (component && component.type === 'component') {
      setEditingComponent(component);
      setShowComponentProperties(true);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header with project info and back button - only show if project exists */}
      {project && onBackToDashboard && (
        <div className="bg-white border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={onBackToDashboard}
                className="flex items-center px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Projects
              </button>
              <div className="h-6 border-l border-gray-300"></div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">{project.name}</h1>
                {project.description && (
                  <p className="text-sm text-gray-600">{project.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-4 text-sm text-gray-500">
              <span>Version {project.version}</span>
              <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">
                {project.status}
              </span>
              {onSwitchToSymbolEditor && (
                <button
                  onClick={onSwitchToSymbolEditor}
                  className="flex items-center px-3 py-1 text-sm bg-yellow-100 text-yellow-700 hover:bg-yellow-200 rounded transition-colors"
                  title="Open Symbol Editor"
                >
                  <Zap className="w-3 h-3 mr-1" />
                  Symbol Editor
                </button>
              )}
              {currentSchematic && (
                <>
                  <button
                    onClick={saveNow}
                    disabled={isSaving}
                    className="flex items-center px-3 py-1 text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 rounded transition-colors disabled:opacity-50"
                    title="Save schematic now"
                  >
                    <Save className="w-3 h-3 mr-1" />
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={handleDownload}
                    className="flex items-center px-3 py-1 text-sm bg-green-100 text-green-700 hover:bg-green-200 rounded transition-colors"
                    title="Download KiCad schematic file"
                  >
                    <Download className="w-3 h-3 mr-1" />
                    Download
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <Toolbar 
        onOpenComponentLibrary={() => setShowComponentLibrary(true)} 
        hasActiveSchematic={currentSchematic !== null}
      />
      
      {/* Main editor area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar - Project Navigation */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
          {project ? (
            <ProjectNavigationPanel 
              project={project}
              onCreateNewSchematic={handleCreateNewSchematic}
              onOpenSchematic={handleOpenSchematic}
              activeFile={currentSchematic ? { type: 'schematic', id: currentSchematic.id } : undefined}
              refreshTrigger={refreshProjectNav}
            />
          ) : (
            <div className="p-4 text-center text-gray-500">
              <p>No project loaded</p>
            </div>
          )}
        </div>

        {/* Canvas area */}
        <div 
          id="canvas-container" 
          className="flex-1 relative focus:outline-none" 
          tabIndex={0}
          style={{ outline: 'none' }}
        >
          <Canvas 
            width={dimensions.width} 
            height={dimensions.height}
            selectedComponent={selectedComponent}
            hasActiveSchematic={currentSchematic !== null}
            currentSchematic={currentSchematic}
            project={project}
            onComponentDoubleClick={handleComponentDoubleClick}
          />
        </div>

        {/* Right sidebar - Properties */}
        <div className="w-80 bg-white border-l border-gray-200 flex flex-col">
          <PropertiesPanel 
            selectedObject={selectedObject}
            selectedComponent={selectedComponent}
            onPropertyChange={handlePropertyChange}
          />
        </div>
      </div>

      {/* Component Library Modal */}
      <ComponentLibraryModal
        isOpen={showComponentLibrary}
        onClose={() => setShowComponentLibrary(false)}
        onComponentSelect={handleComponentSelect}
      />

      {/* Create Schematic Modal */}
      {project && (
        <CreateSchematicModal
          isOpen={showCreateSchematic}
          onClose={() => setShowCreateSchematic(false)}
          project={project}
          onSchematicCreated={handleSchematicCreated}
        />
      )}

      {/* Component Properties Modal */}
      <ComponentPropertiesModal
        isOpen={showComponentProperties}
        onClose={() => {
          setShowComponentProperties(false);
          setEditingComponent(null);
        }}
        component={editingComponent}
      />

      {/* Status bar */}
      <div className="h-8 bg-gray-100 border-t border-gray-200 px-4 flex items-center text-sm text-gray-600">
        <span>{currentSchematic ? `Editing: ${currentSchematic.name}` : 'No schematic active - Create or open a schematic to start drawing'}</span>
        <div className="ml-auto flex items-center space-x-4">
          {currentSchematic && (
            <>
              <span>Grid: {useCanvasStore.getState().gridConfig.size}px</span>
              <span>Selected: {selectedObjects.length} object{selectedObjects.length !== 1 ? 's' : ''}</span>
              {isSaving && (
                <span className="flex items-center text-blue-600">
                  <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse mr-2"></div>
                  Autosaving...
                </span>
              )}
              {!isSaving && (
                <span className="text-green-600">Saved</span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}; 