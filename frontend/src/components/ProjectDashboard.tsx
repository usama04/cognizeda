import React, { useState, useEffect } from 'react';
import { Plus, FolderOpen, Calendar, ChevronRight, Loader2, X } from 'lucide-react';
import type { ProjectResponse, ProjectCreate } from '../types/api';
import { projectApi } from '../api/services';

interface ProjectDashboardProps {
  onProjectOpen: (project: ProjectResponse) => void;
}

export const ProjectDashboard: React.FC<ProjectDashboardProps> = ({ onProjectOpen }) => {
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProject, setNewProject] = useState<ProjectCreate>({
    name: '',
    description: '',
    project_type: 'project'
  });

  const loadProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await projectApi.getAll({ status: 'active' });
      setProjects(data);
    } catch (err) {
      setError('Failed to load projects');
      console.error('Error loading projects:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.name.trim()) return;

    try {
      const created = await projectApi.create(newProject);
      setProjects(prev => [created, ...prev]);
      setShowCreateModal(false);
      setNewProject({ name: '', description: '', project_type: 'project' });
      onProjectOpen(created);
    } catch (err) {
      console.error('Error creating project:', err);
      setError('Failed to create project');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const renderProjectCard = (project: ProjectResponse) => (
              <div
                key={project.id}
                onClick={() => onProjectOpen(project)}
      className="bg-panel border border-border-primary rounded-lg p-6 group cursor-pointer transition-all hover:border-primary hover:-translate-y-1"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
          <h3 className="text-lg font-semibold text-text-primary group-hover:text-primary transition-colors">
                      {project.name}
                    </h3>
                    {project.description && (
            <p className="text-sm text-text-secondary mt-1 line-clamp-2">
                        {project.description}
                      </p>
                    )}
                  </div>
        <ChevronRight className="w-5 h-5 text-text-tertiary group-hover:text-primary transition-colors" />
                </div>

      <div className="flex items-center justify-between text-sm text-text-secondary">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-4 h-4" />
          <span>{formatDate(project.updated_at)}</span>
                  </div>
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      project.status === 'active' 
              ? 'bg-green-900/50 text-green-300' 
              : 'bg-gray-700 text-gray-300'
                    }`}>
                      {project.status}
                    </span>
                  </div>
                </div>
  );

  const renderEmptyState = () => (
    <div className="text-center col-span-full py-16">
      <FolderOpen className="w-16 h-16 text-text-tertiary mx-auto mb-4" />
      <h3 className="text-xl font-semibold text-text-primary mb-2">No projects yet</h3>
      <p className="text-text-secondary mb-6">Create your first electronic design project to get started.</p>
      <button
        onClick={() => setShowCreateModal(true)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 transition-colors"
      >
        <Plus className="w-5 h-5" />
        Create Project
      </button>
    </div>
  );
  
  const renderLoadingState = () => (
    <div className="text-center col-span-full py-16">
        <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-4" />
        <p className="text-text-secondary">Loading projects...</p>
    </div>
  );

  return (
    <div className="container mx-auto p-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Projects</h1>
          <p className="text-text-secondary mt-1">Manage all your electronic design projects.</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white font-semibold rounded-lg hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-5 h-5" />
          New Project
        </button>
              </div>

      {error && (
        <div className="mb-6 bg-red-900/50 border border-red-500/50 rounded-lg p-4">
          <p className="text-red-300">{error}</p>
          </div>
        )}

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {loading ? renderLoadingState() : (projects.length > 0 ? projects.map(renderProjectCard) : renderEmptyState())}
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-panel rounded-lg max-w-md w-full p-6 border border-border-primary">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-text-primary">Create New Project</h2>
                <button onClick={() => setShowCreateModal(false)} className="text-text-secondary hover:text-text-primary">
                    <X className="w-5 h-5" />
                </button>
            </div>
            
            <form onSubmit={handleCreateProject}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-text-secondary mb-2">
                  Project Name *
                </label>
                <input
                  type="text"
                  value={newProject.name}
                  onChange={(e) => setNewProject(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-background border border-border-secondary rounded-md focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  placeholder="e.g., 'Arduino Power Shield'"
                  required
                />
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-text-secondary mb-2">
                  Description
                </label>
                <textarea
                  value={newProject.description || ''}
                  onChange={(e) => setNewProject(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 bg-background border border-border-secondary rounded-md focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  placeholder="A brief description of the project (optional)"
                  rows={3}
                />
              </div>

              <div className="flex space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewProject({ name: '', description: '', project_type: 'project' });
                  }}
                  className="flex-1 px-4 py-2 border border-border-secondary text-text-primary rounded-md hover:bg-border-primary transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary text-white font-semibold rounded-md hover:bg-primary/90 transition-colors"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
