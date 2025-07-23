import React from 'react';
import type { ComponentResponse } from '../../types/api';
import type { CanvasObject } from '../../types/canvas';
import { Package, ExternalLink, Copy, Edit2 } from 'lucide-react';

interface PropertiesPanelProps {
  selectedObject?: CanvasObject | null;
  selectedComponent?: ComponentResponse | null;
  onPropertyChange?: (property: string, value: any) => void;
  isSymbolEditor?: boolean;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedObject,
  selectedComponent,
  onPropertyChange
}) => {
  const handleInputChange = (property: string, value: any) => {
    onPropertyChange?.(property, value);
  };

  const renderComponentProperties = (component: ComponentResponse) => (
    <div className="space-y-4">
      {/* Component header */}
      <div className="flex items-start space-x-3 p-3 bg-blue-50 rounded-lg">
        <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
          <Package className="w-5 h-5 text-blue-600" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-gray-900 truncate">{component.name}</h4>
          <p className="text-sm text-gray-500">{component.reference_prefix}</p>
          {component.manufacturer && (
            <p className="text-xs text-gray-400">{component.manufacturer}</p>
          )}
        </div>
        {component.is_verified && (
          <div className="flex-shrink-0">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          </div>
        )}
      </div>

      {/* Basic information */}
      <div>
        <h5 className="font-medium text-gray-900 mb-2">Basic Information</h5>
        <div className="space-y-2">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Library
            </label>
            <div className="px-3 py-2 bg-gray-50 rounded text-sm text-gray-600">
              {component.library_name}
            </div>
          </div>
          
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Type
            </label>
            <div className="px-3 py-2 bg-gray-50 rounded text-sm text-gray-600">
              {component.component_type}
            </div>
          </div>

          {component.description && (
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Description
              </label>
              <div className="px-3 py-2 bg-gray-50 rounded text-sm text-gray-600">
                {component.description}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Component properties */}
      {component.properties && Object.keys(component.properties).length > 0 && (
        <div>
          <h5 className="font-medium text-gray-900 mb-2">Properties</h5>
          <div className="space-y-2">
            {Object.entries(component.properties).map(([key, value]) => (
              <div key={key}>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </label>
                <div className="px-3 py-2 bg-gray-50 rounded text-sm text-gray-600">
                  {String(value)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tags */}
      {component.tags && component.tags.length > 0 && (
        <div>
          <h5 className="font-medium text-gray-900 mb-2">Tags</h5>
          <div className="flex flex-wrap gap-1">
            {component.tags.map((tag, index) => (
              <span
                key={index}
                className="px-2 py-1 bg-gray-100 text-xs text-gray-600 rounded"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Part information */}
      {(component.manufacturer_part_number || component.datasheet_url) && (
        <div>
          <h5 className="font-medium text-gray-900 mb-2">Part Information</h5>
          <div className="space-y-2">
            {component.manufacturer_part_number && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Part Number
                </label>
                <div className="flex items-center space-x-2">
                  <div className="flex-1 px-3 py-2 bg-gray-50 rounded text-sm text-gray-600">
                    {component.manufacturer_part_number}
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(component.manufacturer_part_number!)}
                    className="p-2 text-gray-400 hover:text-gray-600"
                    title="Copy part number"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {component.datasheet_url && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Datasheet
                </label>
                <a
                  href={component.datasheet_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center space-x-2 px-3 py-2 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 text-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open Datasheet</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="pt-2 border-t border-gray-200">
        <button className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm">
          <Package className="w-4 h-4" />
          <span>Add to Schematic</span>
        </button>
      </div>
    </div>
  );

  const renderObjectProperties = (obj: CanvasObject) => (
    <div className="space-y-4">
      {/* Object header */}
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-gray-900">
          {obj.type === 'component' ? 'Component' : 
           obj.type === 'wire' ? 'Wire' :
           obj.type === 'text' ? 'Text' :
           obj.type === 'junction' ? 'Junction' : 'Object'}
        </h4>
        <button className="p-1 text-gray-400 hover:text-gray-600">
          <Edit2 className="w-4 h-4" />
        </button>
      </div>

      {/* Position */}
      <div>
        <h5 className="font-medium text-gray-900 mb-2">Position</h5>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">X</label>
            <input
              type="number"
              value={obj.x}
              onChange={(e) => handleInputChange('x', parseFloat(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Y</label>
            <input
              type="number"
              value={obj.y}
              onChange={(e) => handleInputChange('y', parseFloat(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Rotation */}
      {obj.type === 'component' && (
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">
            Rotation (degrees)
          </label>
          <input
            type="number"
            value={obj.rotation || 0}
            onChange={(e) => handleInputChange('rotation', parseFloat(e.target.value))}
            min="0"
            max="360"
            step="90"
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      )}

      {/* Text-specific properties */}
      {obj.type === 'text' && (
        <>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Text
            </label>
            <input
              type="text"
              value={obj.text || ''}
              onChange={(e) => handleInputChange('text', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Font Size
            </label>
            <input
              type="number"
              value={obj.fontSize || 12}
              onChange={(e) => handleInputChange('fontSize', parseFloat(e.target.value))}
              min="8"
              max="72"
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </>
      )}

      {/* Component-specific properties */}
      {obj.type === 'component' && (
        <>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Reference
            </label>
            <input
              type="text"
              value={obj.reference || ''}
              onChange={(e) => handleInputChange('reference', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Value
            </label>
            <input
              type="text"
              value={obj.value || ''}
              onChange={(e) => handleInputChange('value', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </>
      )}

      {/* Wire-specific properties */}
      {obj.type === 'wire' && (
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">
            Net Name
          </label>
          <input
            type="text"
            value={obj.netName || ''}
            onChange={(e) => handleInputChange('netName', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      )}

      {/* Actions */}
      <div className="pt-2 border-t border-gray-200 space-y-2">
        <button className="w-full px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm">
          Delete Object
        </button>
        <button className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 text-sm">
          Duplicate
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h3 className="font-semibold text-gray-900">Properties</h3>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 min-h-0">
        {selectedComponent ? (
          renderComponentProperties(selectedComponent)
        ) : selectedObject ? (
          renderObjectProperties(selectedObject)
        ) : (
          <div className="text-center text-gray-500 mt-8">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-sm">Select a component or object to view its properties</p>
          </div>
        )}
      </div>
    </div>
  );
};
