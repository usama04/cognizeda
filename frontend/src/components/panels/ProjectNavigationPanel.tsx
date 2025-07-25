import React, { useState, useEffect } from 'react';
import { Plus, FileText, Cpu, ChevronDown, ChevronRight, Trash2, Zap, Loader2, Folder, CircuitBoard, FilePlus, Download } from 'lucide-react';
import type { ProjectResponse, SchematicResponse, PCBResponse, ComponentResponse } from '../../types/api';
import { schematicApi, pcbApi, componentApi } from '../../api/services';
import { CreateSchematicModal } from '../modals/CreateSchematicModal';
import { CreateSymbolModal } from '../modals/CreateSymbolModal';

export interface ProjectNavigationPanelProps {
  project: ProjectResponse;
  onSchematicOpen: (schematic: SchematicResponse) => void;
  onSymbolOpen: (symbol: ComponentResponse) => void;
  activeFileId?: string;
  refreshTrigger?: number;
  isSymbolMode?: boolean;
}

export const ProjectNavigationPanel: React.FC<ProjectNavigationPanelProps> = ({
  project,
  onSchematicOpen,
  onSymbolOpen,
  activeFileId,
  refreshTrigger,
  isSymbolMode,
}) => {
  const [schematics, setSchematics] = useState<SchematicResponse[]>([]);
  const [pcbs, setPcbs] =useState<PCBResponse[]>([]);
  const [symbols, setSymbols] = useState<ComponentResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isCreateSchematicModalOpen, setIsCreateSchematicModalOpen] = useState(false);
  const [isCreateSymbolModalOpen, setIsCreateSymbolModalOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    schematics: true,
    pcbs: true,
    symbols: true,
  });

  const loadProjectFiles = async () => {
    setLoading(true);
    try {
      const [schematicsData, pcbsData, symbolsData] = await Promise.all([
          schematicApi.getByProject(project.id),
        pcbApi.getByProject(project.id),
        // Assuming custom symbols are identified by a specific library or property
        componentApi.search({ library_name: 'Custom', is_active: true }),
        ]);
        setSchematics(schematicsData);
        setPcbs(pcbsData);
      const projectSymbols = symbolsData.filter(s => s.properties?.project_id === project.id);
      setSymbols(projectSymbols);
    } catch (error) {
      console.error('Error loading project files:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjectFiles();
  }, [project.id, refreshTrigger]);

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const handleDelete = async (id: string, type: 'schematic' | 'symbol' | 'pcb') => {
    const typeName = type.charAt(0).toUpperCase() + type.slice(1);
    if (!window.confirm(`Are you sure you want to delete this ${type}? This action cannot be undone.`)) return;
    
    setDeletingId(id);
    try {
      if (type === 'schematic') await schematicApi.delete(id);
      if (type === 'symbol') await componentApi.delete(id);
      if (type === 'pcb') await pcbApi.delete(id);
      await loadProjectFiles();
    } catch (error) {
      console.error(`Error deleting ${type}:`, error);
      alert(`Failed to delete ${type}.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = async (id: string, name: string, type: 'schematic' | 'symbol') => {
    setDownloadingId(id);
    try {
      let downloadUrl: string;
      let fileName: string;
      
      if (type === 'schematic') {
        downloadUrl = await schematicApi.download(id);
        fileName = `${name}.kicad_sch`;
      } else {
        downloadUrl = await componentApi.download(id);
        fileName = `${name}.kicad_sym`;
      }
      
      // Create a temporary link to trigger the download
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up the blob URL if it was created for component download
      if (type === 'symbol') {
        URL.revokeObjectURL(downloadUrl);
      }
    } catch (error) {
      console.error(`Error downloading ${type}:`, error);
      alert(`Failed to download ${type}.`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSchematicCreated = (schematic: SchematicResponse) => {
    setSchematics(prev => [...prev, schematic]);
    onSchematicOpen(schematic);
  };

  const handleSymbolCreated = (symbol: ComponentResponse) => {
    setSymbols(prev => [...prev, symbol]);
    onSymbolOpen(symbol);
  };
  
  const Section = ({ title, icon: Icon, count, children, sectionKey }: {
    title: string;
    icon: React.ElementType;
    count: number;
    children: React.ReactNode;
    sectionKey: keyof typeof expandedSections;
  }) => (
    <div className="mb-2">
      <button
        onClick={() => toggleSection(sectionKey)}
        className="flex items-center w-full px-2 py-1.5 text-sm font-semibold text-text-secondary hover:bg-border-primary rounded-md"
      >
        {expandedSections[sectionKey] ? <ChevronDown className="w-4 h-4 mr-2" /> : <ChevronRight className="w-4 h-4 mr-2" />}
        <Icon className="w-4 h-4 mr-2" />
        <span>{title}</span>
        <span className="ml-auto text-xs text-text-tertiary">{count}</span>
      </button>
      {expandedSections[sectionKey] && <div className="pl-4 mt-1 space-y-1">{children}</div>}
    </div>
  );
  
  const FileItem = ({ item, icon: Icon, onClick, type }: {
    item: SchematicResponse | PCBResponse | ComponentResponse;
    icon: React.ElementType;
    onClick: () => void;
    type: 'schematic' | 'symbol' | 'pcb';
  }) => (
    <div
      onClick={onClick}
      className={`group flex items-center justify-between pl-2 pr-1 py-1 rounded-md cursor-pointer transition-colors ${
        activeFileId === item.id ? 'bg-primary/20 text-primary' : 'text-text-secondary hover:bg-border-primary'
      }`}
    >
      <div className="flex items-center truncate">
        <Icon className="w-4 h-4 mr-2 flex-shrink-0" />
        <span className="truncate text-sm">{item.name}</span>
      </div>
      <div className="flex items-center gap-1">
        {/* Show download button for schematics and symbols */}
        {(type === 'schematic' || type === 'symbol') && (
          <button
            onClick={(e) => { e.stopPropagation(); handleDownload(item.id, item.name, type); }}
            disabled={downloadingId === item.id}
            className="p-1 opacity-0 group-hover:opacity-100 text-text-tertiary hover:text-blue-400 rounded-md transition-opacity"
            title={`Download ${type}`}
          >
            {downloadingId === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
          </button>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); handleDelete(item.id, type); }}
          disabled={deletingId === item.id}
          className="p-1 opacity-0 group-hover:opacity-100 text-text-tertiary hover:text-red-500 rounded-md transition-opacity"
          title={`Delete ${type}`}
        >
          {deletingId === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-panel text-text-primary w-64 border-r border-border-primary">
      {/* Panel Header */}
      <div className="p-4 border-b border-border-primary">
        <h2 className="text-base font-semibold truncate" title={project.name}>{project.name}</h2>
        <p className="text-xs text-text-secondary">{isSymbolMode ? 'Custom Symbols' : 'Project Files'}</p>
      </div>

      {/* File Tree */}
      <div className="flex-1 p-2 overflow-y-auto">
        {loading ? (
          <div className="flex justify-center items-center h-full">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
          </div>
        ) : (
          <>
            <Section title="Schematics" icon={FileText} count={schematics.length} sectionKey="schematics">
              {schematics.length > 0 ? (
                schematics.map(s => <FileItem key={s.id} item={s} icon={FileText} onClick={() => onSchematicOpen(s)} type="schematic" />)
              ) : (
                <p className="text-xs text-text-tertiary pl-2 py-1">No schematics</p>
              )}
               <button 
                 onClick={() => setIsCreateSchematicModalOpen(true)}
                 className="flex items-center w-full mt-1 px-2 py-1 text-sm text-blue-400 hover:bg-blue-900/50 rounded"
               >
                 <FilePlus className="w-4 h-4 mr-2"/>
                 New Schematic
              </button>
            </Section>

            <Section title="PCBs" icon={CircuitBoard} count={pcbs.length} sectionKey="pcbs">
              {pcbs.length > 0 ? (
                pcbs.map(p => <FileItem key={p.id} item={p} icon={CircuitBoard} onClick={() => { /* onOpenPCB?.(p) */ }} type="pcb" />)
              ) : (
                <p className="text-xs text-text-tertiary pl-2 py-1">No PCBs</p>
              )}
               <button className="flex items-center w-full mt-1 px-2 py-1 text-sm text-green-400 hover:bg-green-900/50 rounded">
                 <FilePlus className="w-4 h-4 mr-2"/>
                 New PCB
              </button>
            </Section>
            
            <Section title="Custom Symbols" icon={Zap} count={symbols.length} sectionKey="symbols">
              {symbols.length > 0 ? (
                symbols.map(s => <FileItem key={s.id} item={s} icon={Zap} onClick={() => onSymbolOpen(s)} type="symbol" />)
              ) : (
                <p className="text-xs text-text-tertiary pl-2 py-1">No custom symbols</p>
              )}
               <button 
                 onClick={() => setIsCreateSymbolModalOpen(true)}
                 className="flex items-center w-full mt-1 px-2 py-1 text-sm text-yellow-400 hover:bg-yellow-900/50 rounded"
               >
                 <FilePlus className="w-4 h-4 mr-2"/>
            New Symbol
          </button>
            </Section>
          </>
        )}
      </div>

      {/* Modals */}
      <CreateSchematicModal
        isOpen={isCreateSchematicModalOpen}
        onClose={() => setIsCreateSchematicModalOpen(false)}
        project={project}
        onSchematicCreated={handleSchematicCreated}
      />

      <CreateSymbolModal
        isOpen={isCreateSymbolModalOpen}
        onClose={() => setIsCreateSymbolModalOpen(false)}
        project={project}
        onSymbolCreated={handleSymbolCreated}
      />
    </div>
  );
};
