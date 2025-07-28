import { useState } from 'react';
import type { ProjectResponse, SchematicResponse, ComponentResponse } from './types/api';
import { ProjectDashboard } from './components/ProjectDashboard';
import { SchematicEditor } from './components/SchematicEditor';
import { SymbolEditor } from './components/SymbolEditor';
import Layout from './components/layout/Layout';
import { ProjectNavigationPanel } from './components/panels/ProjectNavigationPanel';
import { AIAssistantPanel } from './components/panels/AIAssistantPanel';
import { useCanvasStore } from './stores/canvasStore';
import { FloatingPropertiesPanel } from './components/FloatingPropertiesPanel';

function App() {
  const [currentProject, setCurrentProject] = useState<ProjectResponse | undefined>(undefined);
  const [currentSchematic, setCurrentSchematic] = useState<SchematicResponse | undefined>(undefined);
  const [currentSymbol, setCurrentSymbol] = useState<ComponentResponse | undefined>(undefined);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [aiAssistantWidth, setAiAssistantWidth] = useState(320);
  const clearObjects = useCanvasStore((state) => state.clearObjects);
  const selectedObjects = useCanvasStore((state) => state.selectedObjects);

  const handleProjectOpen = (project: ProjectResponse) => {
    setCurrentProject(project);
    setCurrentSchematic(undefined);
    setCurrentSymbol(undefined);
    clearObjects();
  };

  const handleBackToDashboard = () => {
    setCurrentProject(undefined);
    setCurrentSchematic(undefined);
    setCurrentSymbol(undefined);
    clearObjects();
  };

  const handleSchematicOpen = (schematic: SchematicResponse) => {
    setCurrentSchematic(schematic);
    setCurrentSymbol(undefined);
  };

  const handleSymbolOpen = (symbol: ComponentResponse) => {
    setCurrentSymbol(symbol);
    setCurrentSchematic(undefined);
  };

  const handleRefresh = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  if (!currentProject) {
    return (
      <Layout>
        <ProjectDashboard onProjectOpen={handleProjectOpen} />
      </Layout>
    );
  }

  // Layout for Editor Views
  if (currentSchematic) {
  return (
      <Layout
        leftSidebar={
          <ProjectNavigationPanel
            project={currentProject}
            onSchematicOpen={handleSchematicOpen}
            onSymbolOpen={handleSymbolOpen}
            refreshTrigger={refreshTrigger}
          />
        }
        rightSidebar={<AIAssistantPanel width={aiAssistantWidth} onWidthChange={setAiAssistantWidth} />}
        rightSidebarWidth={aiAssistantWidth}
      >
        <SchematicEditor 
          project={currentProject}
          schematic={currentSchematic}
          onBackToProject={() => setCurrentSchematic(undefined)}
          onSymbolOpen={handleSymbolOpen}
        />
      </Layout>
    );
  }

  if (currentSymbol) {
    return (
      <Layout
        leftSidebar={
          <ProjectNavigationPanel
            project={currentProject}
            onSchematicOpen={handleSchematicOpen}
            onSymbolOpen={handleSymbolOpen}
            refreshTrigger={refreshTrigger}
          />
        }
        rightSidebar={<AIAssistantPanel width={aiAssistantWidth} onWidthChange={setAiAssistantWidth} />}
        rightSidebarWidth={aiAssistantWidth}
      >
        <SymbolEditor
          project={currentProject}
          symbol={currentSymbol}
          onBackToProject={() => setCurrentSymbol(undefined)}
          onRefresh={handleRefresh}
        />
      </Layout>
    );
  }

  // Project is open, but no schematic or symbol is selected
  return (
    <Layout
      leftSidebar={
        <ProjectNavigationPanel
          project={currentProject}
          onSchematicOpen={handleSchematicOpen}
          onSymbolOpen={handleSymbolOpen}
          refreshTrigger={refreshTrigger}
        />
      }
      rightSidebar={<AIAssistantPanel width={aiAssistantWidth} onWidthChange={setAiAssistantWidth} />}
      rightSidebarWidth={aiAssistantWidth}
    >
      <div className="relative flex-1 h-full">
        <div className="flex items-center justify-center h-full bg-panel rounded-lg">
          <div className="text-center">
            <h2 className="text-2xl font-semibold mb-2 text-text-primary">No File Selected</h2>
            <p className="text-text-secondary">Select a schematic or symbol from the panel to start editing.</p>
          </div>
        </div>
        {selectedObjects.length > 0 && <FloatingPropertiesPanel />}
    </div>
    </Layout>
  );
}

export default App;
