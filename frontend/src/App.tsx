import { useState } from 'react';
import { SchematicEditor } from './components/SchematicEditor';
import { ProjectDashboard } from './components/ProjectDashboard';
import type { ProjectResponse } from './types/api';
import './App.css';

function App() {
  const [currentProject, setCurrentProject] = useState<ProjectResponse | null>(null);

  const handleProjectOpen = (project: ProjectResponse) => {
    setCurrentProject(project);
  };

  const handleBackToDashboard = () => {
    setCurrentProject(null);
  };

  return (
    <div className="App">
      {currentProject ? (
        <SchematicEditor 
          project={currentProject}
          onBackToDashboard={handleBackToDashboard}
        />
      ) : (
        <ProjectDashboard onProjectOpen={handleProjectOpen} />
      )}
    </div>
  );
}

export default App;
