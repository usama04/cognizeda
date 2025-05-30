import React, { useState, useEffect } from 'react';
import { Plus, FileText, Cpu, ChevronDown, ChevronRight, FolderOpen } from 'lucide-react';
import type { ProjectResponse, SchematicResponse, PCBResponse } from '../../types/api';
import { schematicApi, pcbApi } from '../../api/services';

interface ProjectNavigationPanelProps {
  project: ProjectResponse;
  onCreateNewSchematic: () => void;
  onOpenSchematic: (schematic: SchematicResponse) => void;
  activeFile?: { type: 'schematic' | 'pcb'; id: string };
  refreshTrigger?: number; // Add refresh trigger
}

export const ProjectNavigationPanel: React.FC<ProjectNavigationPanelProps> = ({
  project,
  onCreateNewSchematic,
  onOpenSchematic,
  activeFile,
  refreshTrigger = 0
}) => {
  const [schematics, setSchematics] = useState<SchematicResponse[]>([]);
  const [pcbs, setPcbs] = useState<PCBResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSections, setExpandedSections] = useState<{ [key: string]: boolean }>({
    schematics: true,
    pcbs: true
  });

  // Load project files
  const loadProjectFiles = async () => {
    setLoading(true);
    try {
      const [schematicsData, pcbsData] = await Promise.all([
        schematicApi.getByProject(project.id),
        pcbApi.getByProject(project.id)
      ]);
      setSchematics(schematicsData);
      setPcbs(pcbsData);
    } catch (error) {
      console.error('Error loading project files:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjectFiles();
  }, [project.id, refreshTrigger]); // Add refreshTrigger to dependencies

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const isActiveFile = (type: 'schematic' | 'pcb', id: string) => {
    return activeFile?.type === type && activeFile?.id === id;
  };

  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-900 mb-1">Project Files</h2>
        <p className="text-xs text-gray-600 truncate">{project.name}</p>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-center">
            <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-2"></div>
            <p className="text-xs text-gray-500">Loading files...</p>
          </div>
        ) : (
          <div className="p-2">
            {/* Schematics Section */}
            <div className="mb-4">
              <button
                onClick={() => toggleSection('schematics')}
                className="flex items-center w-full px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded"
              >
                {expandedSections.schematics ? (
                  <ChevronDown className="w-4 h-4 mr-1" />
                ) : (
                  <ChevronRight className="w-4 h-4 mr-1" />
                )}
                <FileText className="w-4 h-4 mr-2 text-blue-500" />
                Schematics ({schematics.length})
              </button>

              {expandedSections.schematics && (
                <div className="ml-6 mt-1">
                  {schematics.length === 0 ? (
                    <p className="text-xs text-gray-500 py-2">No schematics yet</p>
                  ) : (
                    schematics.map((schematic) => (
                      <button
                        key={schematic.id}
                        onClick={() => onOpenSchematic(schematic)}
                        className={`flex items-center w-full px-2 py-1 text-sm rounded hover:bg-gray-100 ${
                          isActiveFile('schematic', schematic.id) 
                            ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-500' 
                            : 'text-gray-700'
                        }`}
                      >
                        <FileText className="w-4 h-4 mr-2 text-gray-400" />
                        <span className="truncate">{schematic.name}</span>
                      </button>
                    ))
                  )}
                  
                  {/* Add New Schematic Button */}
                  <button
                    onClick={onCreateNewSchematic}
                    className="flex items-center w-full px-2 py-1 text-sm text-blue-600 hover:bg-blue-50 rounded"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Schematic
                  </button>
                </div>
              )}
            </div>

            {/* PCBs Section */}
            <div className="mb-4">
              <button
                onClick={() => toggleSection('pcbs')}
                className="flex items-center w-full px-2 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded"
              >
                {expandedSections.pcbs ? (
                  <ChevronDown className="w-4 h-4 mr-1" />
                ) : (
                  <ChevronRight className="w-4 h-4 mr-1" />
                )}
                <Cpu className="w-4 h-4 mr-2 text-green-500" />
                PCBs ({pcbs.length})
              </button>

              {expandedSections.pcbs && (
                <div className="ml-6 mt-1">
                  {pcbs.length === 0 ? (
                    <p className="text-xs text-gray-500 py-2">No PCBs yet</p>
                  ) : (
                    pcbs.map((pcb) => (
                      <button
                        key={pcb.id}
                        onClick={() => {/* TODO: Implement PCB opening */}}
                        className={`flex items-center w-full px-2 py-1 text-sm rounded hover:bg-gray-100 ${
                          isActiveFile('pcb', pcb.id) 
                            ? 'bg-green-50 text-green-700 border-r-2 border-green-500' 
                            : 'text-gray-700'
                        }`}
                      >
                        <Cpu className="w-4 h-4 mr-2 text-gray-400" />
                        <span className="truncate">{pcb.name}</span>
                      </button>
                    ))
                  )}
                  
                  {/* Add New PCB Button - TODO: Implement */}
                  <button
                    onClick={() => {/* TODO: Implement PCB creation */}}
                    className="flex items-center w-full px-2 py-1 text-sm text-green-600 hover:bg-green-50 rounded"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add PCB
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="p-4 border-t border-gray-200">
        <button
          onClick={onCreateNewSchematic}
          className="w-full flex items-center justify-center px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Schematic
        </button>
      </div>
    </div>
  );
};
