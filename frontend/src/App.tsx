import { useState, useEffect } from 'react';
import { SchematicEditor } from './components/SchematicEditor';
import { SymbolEditor } from './components/SymbolEditor';
import { ProjectDashboard } from './components/ProjectDashboard';
import { setupButtonVisibilityObserver } from './utils/buttonFixes';
import { useCanvasStore } from './stores/canvasStore';
import type { ProjectResponse } from './types/api';
import './App.css';

type EditorMode = 'schematic' | 'symbol' | null;

function App() {
  const [currentProject, setCurrentProject] = useState<ProjectResponse | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>(null);

  // Setup button visibility fixes
  useEffect(() => {
    setupButtonVisibilityObserver();
  }, []);

  const handleProjectOpen = (project: ProjectResponse) => {
    setCurrentProject(project);
    setEditorMode('schematic'); // Default to schematic editor
  };

  const handleBackToDashboard = () => {
    setCurrentProject(null);
    setEditorMode(null);
  };

  const handleSwitchToSymbolEditor = () => {
    // Clear canvas when switching to symbol editor
    useCanvasStore.getState().clearObjects();
    useCanvasStore.getState().setMode('select');
    setEditorMode('symbol');
  };

  const handleSwitchToSchematicEditor = () => {
    // Clear canvas when switching to schematic editor
    useCanvasStore.getState().clearObjects();
    useCanvasStore.getState().setMode('select');
    setEditorMode('schematic');
  };

  return (
    <div className="App">
      {currentProject && editorMode === 'schematic' ? (
        <SchematicEditor 
          project={currentProject}
          onBackToDashboard={handleBackToDashboard}
          onSwitchToSymbolEditor={handleSwitchToSymbolEditor}
        />
      ) : currentProject && editorMode === 'symbol' ? (
        <SymbolEditor
          project={currentProject}
          onBackToDashboard={handleBackToDashboard}
          onSwitchToSchematicEditor={handleSwitchToSchematicEditor}
        />
      ) : (
        <ProjectDashboard onProjectOpen={handleProjectOpen} />
      )}
    </div>
  );
}

export default App;
