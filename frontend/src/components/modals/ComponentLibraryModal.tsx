import React, { useState, useEffect } from 'react';
import { Search, Package, Cpu, Zap, X } from 'lucide-react';
import type { ComponentResponse, ComponentSearchParams } from '../../types/api';
import { componentApi } from '../../api/services';

interface ComponentLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComponentSelect: (component: ComponentResponse) => void;
}

interface Library {
  name: string;
  componentCount: number;
  isExpanded: boolean;
}

export const ComponentLibraryModal: React.FC<ComponentLibraryModalProps> = ({ 
  isOpen, 
  onClose, 
  onComponentSelect 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLibrary, setSelectedLibrary] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [libraries, setLibraries] = useState<Library[]>([]);
  const [components, setComponents] = useState<ComponentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Component type icons mapping
  const getTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'resistor':
      case 'capacitor':
      case 'inductor':
        return <Package className="w-4 h-4" />;
      case 'ic':
      case 'microcontroller':
      case 'processor':
        return <Cpu className="w-4 h-4" />;
      case 'connector':
      case 'switch':
      case 'relay':
        return <Zap className="w-4 h-4" />;
      default:
        return <Package className="w-4 h-4" />;
    }
  };

  // Load available libraries
  const loadLibraries = async () => {
    try {
      const libraryNames = await componentApi.getLibraries();
      
      // Convert to library objects with metadata
      const libraryData: Library[] = await Promise.all(
        libraryNames.map(async (name) => {
          try {
            const components = await componentApi.getByLibrary(name, { limit: 1000 });
            return {
              name,
              componentCount: components.length,
              isExpanded: false
            };
          } catch (error) {
            return {
              name,
              componentCount: 0,
              isExpanded: false
            };
          }
        })
      );
      
      setLibraries(libraryData);
    } catch (err) {
      setError('Failed to load libraries');
      console.error('Error loading libraries:', err);
    }
  };

  // Search components
  const searchComponents = async (params: ComponentSearchParams = {}) => {
    setLoading(true);
    setError(null);
    
    try {
      const searchParams: ComponentSearchParams = {
        search: searchTerm || undefined,
        library_name: selectedLibrary || undefined,
        component_type: selectedType || undefined,
        is_active: true,
        limit: 100,
        offset: 0,
        ...params
      };

      const results = await componentApi.search(searchParams);
      setComponents(results);
    } catch (err) {
      setError('Failed to search components');
      console.error('Error searching components:', err);
    } finally {
      setLoading(false);
    }
  };

  // Load initial data when modal opens
  useEffect(() => {
    if (isOpen) {
      loadLibraries();
      searchComponents();
    }
  }, [isOpen]);

  // Search when filters change
  useEffect(() => {
    if (!isOpen) return;
    
    const timeoutId = setTimeout(() => {
      searchComponents();
    }, 300); // Debounce search

    return () => clearTimeout(timeoutId);
  }, [searchTerm, selectedLibrary, selectedType, isOpen]);

  // Handle component selection
  const handleComponentSelect = (component: ComponentResponse) => {
    onComponentSelect(component);
    onClose();
  };

  // Clear filters
  const clearFilters = () => {
    setSearchTerm('');
    setSelectedLibrary(null);
    setSelectedType(null);
  };

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg w-full max-w-4xl h-5/6 flex flex-col">
        {/* Modal Header */}
        <div className="flex-shrink-0 flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Component Library</h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left side - Filters */}
          <div className="w-80 border-r border-gray-200 p-6">
            {/* Search */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search components..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Filters */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Library
                </label>
                <select
                  value={selectedLibrary || ''}
                  onChange={(e) => setSelectedLibrary(e.target.value || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">All Libraries</option>
                  {libraries.map((library) => (
                    <option key={library.name} value={library.name}>
                      {library.name} ({library.componentCount})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Component Type
                </label>
                <select
                  value={selectedType || ''}
                  onChange={(e) => setSelectedType(e.target.value || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">All Types</option>
                  <option value="resistor">Resistors</option>
                  <option value="capacitor">Capacitors</option>
                  <option value="inductor">Inductors</option>
                  <option value="ic">ICs</option>
                  <option value="connector">Connectors</option>
                  <option value="switch">Switches</option>
                  <option value="diode">Diodes</option>
                  <option value="transistor">Transistors</option>
                </select>
              </div>

              {/* Clear filters */}
              {(searchTerm || selectedLibrary || selectedType) && (
                <button
                  onClick={clearFilters}
                  className="w-full text-sm text-blue-600 hover:text-blue-800 py-2"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Right side - Component List */}
          <div className="flex-1 flex flex-col">
            {/* Error message */}
            {error && (
              <div className="flex-shrink-0 px-6 py-3 bg-red-50 border-b border-red-200">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* Component list */}
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="p-8 text-center text-gray-500">
                  <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                  Loading components...
                </div>
              ) : components.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p>No components found</p>
                  <p className="text-sm mt-1">Try adjusting your search filters</p>
                </div>
              ) : (
                <div className="p-4">
                  <div className="grid grid-cols-1 gap-2">
                    {components.map((component) => (
                      <div
                        key={component.id}
                        onClick={() => handleComponentSelect(component)}
                        className="flex items-center p-4 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent hover:border-blue-200 hover:shadow-sm transition-all group"
                      >
                        {/* Component icon */}
                        <div className="flex-shrink-0 w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-4 group-hover:bg-blue-50">
                          {getTypeIcon(component.component_type)}
                        </div>

                        {/* Component info */}
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-gray-900 truncate">
                            {component.name}
                          </div>
                          <div className="text-sm text-gray-500 truncate">
                            {component.reference_prefix} • {component.library_name}
                          </div>
                          {component.description && (
                            <div className="text-sm text-gray-400 truncate mt-1">
                              {component.description}
                            </div>
                          )}
                          {component.manufacturer && (
                            <div className="text-xs text-gray-400 truncate">
                              {component.manufacturer}
                            </div>
                          )}
                        </div>

                        {/* Verified badge */}
                        {component.is_verified && (
                          <div className="flex-shrink-0 ml-4">
                            <div className="flex items-center text-green-600">
                              <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                              <span className="text-xs">Verified</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer with component count */}
            <div className="flex-shrink-0 p-4 border-t border-gray-200 bg-gray-50">
              <div className="text-sm text-gray-500 text-center">
                {components.length} component{components.length !== 1 ? 's' : ''} found
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
