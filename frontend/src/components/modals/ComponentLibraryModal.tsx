import React, { useState, useEffect } from 'react';
import { Search, Package, Cpu, Zap, X, Loader2, Book, ChevronsRight } from 'lucide-react';
import type { ComponentResponse, ComponentSearchParams } from '../../types/api';
import { componentApi } from '../../api/services';
import { ComponentThumbnail } from '../tools/ComponentThumbnail';

interface ComponentLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComponentSelect: (component: ComponentResponse) => void;
}

interface Library {
  name: string;
  componentCount: number;
}

export const ComponentLibraryModal: React.FC<ComponentLibraryModalProps> = ({ 
  isOpen, 
  onClose, 
  onComponentSelect 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLibrary, setSelectedLibrary] = useState<string | null>(null);
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [components, setComponents] = useState<ComponentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingLibraries, setLoadingLibraries] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const getTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'resistor':
      case 'capacitor':
      case 'inductor':
        return <Package className="w-8 h-8 text-text-secondary" />;
      case 'ic':
      case 'microcontroller':
      case 'processor':
        return <Cpu className="w-8 h-8 text-text-secondary" />;
      case 'connector':
      case 'switch':
      case 'relay':
        return <Zap className="w-8 h-8 text-text-secondary" />;
      default:
        return <Package className="w-8 h-8 text-text-secondary" />;
    }
  };

  const loadLibraries = async () => {
    setLoadingLibraries(true);
    try {
      const libraryNames = await componentApi.getLibraries();
      const libraryData: Library[] = await Promise.all(
        libraryNames.map(async (name) => {
          try {
            // This is inefficient but necessary for now to get counts.
            const components = await componentApi.getByLibrary(name, { limit: 20000 });
            return { name, componentCount: components.length };
          } catch {
            return { name, componentCount: 0 };
          }
        })
      );
      setLibraries(libraryData);
    } catch (err) {
      setError('Failed to load libraries');
    } finally {
      setLoadingLibraries(false);
    }
  };

  const searchComponents = async (params: ComponentSearchParams = {}) => {
    setLoading(true);
    setError(null);
    
    try {
      const searchParams: ComponentSearchParams = {
        search_query: searchTerm || undefined,
        library_name: selectedLibrary || undefined,
        is_active: true,
        limit: 100,
        offset: 0,
        ...params
      };
      const results = await componentApi.search(searchParams);
      setComponents(results);
    } catch (err) {
      setError('Failed to search components');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadLibraries();
      searchComponents();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timeoutId = setTimeout(() => searchComponents(), 300);
    return () => clearTimeout(timeoutId);
  }, [searchTerm, selectedLibrary, isOpen]);

  const handleComponentSelect = (component: ComponentResponse) => {
    onComponentSelect(component);
    onClose();
  };

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-panel border border-border-primary rounded-lg w-full max-w-6xl h-[90vh] flex flex-col">
        <div className="flex-shrink-0 flex items-center justify-between p-4 border-b border-border-primary">
          <h2 className="text-xl font-semibold text-text-primary">Component Library</h2>
          <button
            onClick={onClose}
            className="p-2 text-text-secondary hover:text-text-primary hover:bg-border-primary rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Left Sidebar - Filters */}
          <aside className="w-72 border-r border-border-primary p-6 overflow-y-auto">
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary w-5 h-5" />
              <input
                type="text"
                placeholder="Search components..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-background border border-border-secondary rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              />
            </div>

            <h3 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-3">Libraries</h3>
            {loadingLibraries ? (
                 <div className="text-center py-4">
                    <Loader2 className="w-6 h-6 text-primary animate-spin mx-auto" />
              </div>
            ) : (
                <ul className="space-y-1">
                <li
                    onClick={() => setSelectedLibrary(null)}
                    className={`flex justify-between items-center px-3 py-2 text-sm rounded-md cursor-pointer transition-colors ${
                    !selectedLibrary ? 'bg-primary/20 text-primary font-semibold' : 'text-text-secondary hover:bg-border-primary hover:text-text-primary'
                    }`}
                >
                    <span>All Libraries</span>
                    <ChevronsRight className="w-4 h-4" />
                </li>
                {libraries.map((lib) => (
                    <li
                    key={lib.name}
                    onClick={() => setSelectedLibrary(lib.name)}
                    className={`flex justify-between items-center px-3 py-2 text-sm rounded-md cursor-pointer transition-colors ${
                        selectedLibrary === lib.name ? 'bg-primary/20 text-primary font-semibold' : 'text-text-secondary hover:bg-border-primary hover:text-text-primary'
                    }`}
                    >
                    <span>{lib.name}</span>
                    <span className="text-xs text-text-tertiary">{lib.componentCount}</span>
                    </li>
                ))}
                </ul>
            )}
          </aside>

          {/* Right side - Component List */}
          <main className="flex-1 flex flex-col">
            {error && (
              <div className="flex-shrink-0 px-6 py-3 bg-red-900/50 border-b border-red-500/50">
                <p className="text-sm text-red-200">{error}</p>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {loading ? (
                <div className="flex justify-center items-center h-full">
                    <Loader2 className="w-10 h-10 text-primary animate-spin" />
                </div>
              ) : components.length === 0 ? (
                <div className="flex flex-col justify-center items-center h-full text-center">
                  <Package className="w-16 h-16 text-text-tertiary mb-4" />
                  <h3 className="text-xl font-semibold text-text-primary">No components found</h3>
                  <p className="text-text-secondary mt-1">Try adjusting your search or filters.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {components.map((component) => (
                      <div
                        key={component.id}
                        onClick={() => handleComponentSelect(component)}
                      className="bg-background border border-border-secondary rounded-lg p-4 cursor-pointer transition-all hover:border-primary hover:scale-105 group"
                      >
                      <div className="flex-shrink-0 w-full h-24 bg-panel rounded-md flex items-center justify-center mb-4">
                          <ComponentThumbnail 
                            component={component} 
                            width={88} 
                            height={88}
                          />
                        </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-text-primary truncate" title={component.name}>
                            {component.name}
                        </p>
                        <p className="text-sm text-text-secondary truncate" title={component.library_name}>
                            {component.reference_prefix} • {component.library_name}
                        </p>
                          {component.description && (
                          <p className="text-xs text-text-tertiary truncate mt-1" title={component.description}>
                              {component.description}
                          </p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="flex-shrink-0 p-4 border-t border-border-primary bg-panel">
              <p className="text-sm text-text-secondary text-center">
                {components.length} component{components.length !== 1 ? 's' : ''} found
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};
