import React, { useState, useEffect } from 'react';
import { Search, Package, Cpu, Zap } from 'lucide-react';
import type { ComponentResponse, ComponentSearchParams } from '../../types/api';
import { componentApi } from '../../api/services';

interface ComponentLibraryProps {
  onComponentSelect?: (component: ComponentResponse) => void;
}

interface Library {
  name: string;
  componentCount: number;
  isExpanded: boolean;
}

export const ComponentLibrary: React.FC<ComponentLibraryProps> = ({ onComponentSelect }) => {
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
        search_query: searchTerm || undefined,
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

  // Load initial data
  useEffect(() => {
    loadLibraries();
    searchComponents();
  }, []);

  // Search when filters change
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchComponents();
    }, 300); // Debounce search

    return () => clearTimeout(timeoutId);
  }, [searchTerm, selectedLibrary, selectedType]);

  // Handle component selection
  const handleComponentSelect = (component: ComponentResponse) => {
    onComponentSelect?.(component);
  };

  // Clear filters
  const clearFilters = () => {
    setSearchTerm('');
    setSelectedLibrary(null);
    setSelectedType(null);
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="flex-shrink-0 p-4 border-b border-gray-200">
        <h3 className="font-semibold text-gray-900 mb-3">Component Library</h3>
        
        {/* Search */}
        <div className="relative mb-3">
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
        <div className="space-y-2">
          {/* Library filter */}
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

          {/* Type filter */}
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

          {/* Clear filters */}
          {(searchTerm || selectedLibrary || selectedType) && (
            <button
              onClick={clearFilters}
              className="w-full text-sm text-blue-600 hover:text-blue-800"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex-shrink-0 px-4 py-2 bg-red-50 border-b border-red-200">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {/* Component list */}
      <div className="flex-1 overflow-y-auto bg-white">
        <div className="h-full">
          {loading ? (
          <div className="p-4 text-center text-gray-500">
            <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-2"></div>
            Loading components...
          </div>
          ) : components.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              No components found
            </div>
          ) : (
            <div className="p-2">
              {components.map((component) => (
                <div
                  key={component.id}
                  onClick={() => handleComponentSelect(component)}
                  className="flex items-center p-3 rounded-lg hover:bg-gray-50 cursor-pointer border border-transparent hover:border-gray-200 mb-1 group"
                >
                  {/* Component icon */}
                  <div className="flex-shrink-0 w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mr-3 group-hover:bg-gray-200">
                    {getTypeIcon(component.component_type)}
                  </div>

                  {/* Component info */}
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm text-gray-900 truncate">
                      {component.name}
                    </div>
                    <div className="text-xs text-gray-500 truncate">
                      {component.reference_prefix} • {component.library_name}
                    </div>
                    {component.manufacturer && (
                      <div className="text-xs text-gray-400 truncate">
                        {component.manufacturer}
                      </div>
                    )}
                  </div>

                  {/* Verified badge */}
                  {component.is_verified && (
                    <div className="flex-shrink-0 ml-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer with component count */}
      <div className="flex-shrink-0 p-3 border-t border-gray-200 bg-gray-50">
        <div className="text-xs text-gray-500 text-center">
          {components.length} component{components.length !== 1 ? 's' : ''} found
        </div>
      </div>
    </div>
  );
};
