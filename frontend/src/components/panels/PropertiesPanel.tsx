import React from 'react';
import type { ComponentResponse } from '../../types/api';
import type { CanvasObject } from '../../types/canvas';
import { Package, ExternalLink, Copy, Edit2, Trash2 } from 'lucide-react';

interface PropertiesPanelProps {
  selectedObject?: CanvasObject | null;
  selectedComponent?: ComponentResponse | null;
  onPropertyChange?: (property: string, value: any) => void;
  onDeleteObject?: (id: string) => void;
  onDuplicateObject?: (id: string) => void;
}

const PropertyRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <label className="block text-xs font-medium text-text-secondary mb-1">{label}</label>
    {children}
  </div>
);

const PropertyInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
  <input
    {...props}
    className="w-full px-3 py-1.5 bg-background border border-border-secondary rounded-md text-sm text-text-primary focus:ring-1 focus:ring-primary focus:border-transparent outline-none"
  />
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="border-t border-border-primary pt-4">
        <h5 className="font-semibold text-text-primary mb-3 text-sm">{title}</h5>
        <div className="space-y-3">{children}</div>
    </div>
);


export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedObject,
  selectedComponent,
  onPropertyChange,
  onDeleteObject,
  onDuplicateObject,
}) => {
  const handleInputChange = (property: string, value: any) => {
    onPropertyChange?.(property, value);
  };

  const renderObjectProperties = (obj: CanvasObject) => (
    <>
      <div className="pb-4">
        <h4 className="font-semibold text-text-primary capitalize">{obj.type} Properties</h4>
      </div>
      <div className="space-y-4">
        <Section title="Position">
        <div className="grid grid-cols-2 gap-2">
                <PropertyRow label="X">
                    <PropertyInput
              type="number"
                    value={Math.round(obj.x)}
              onChange={(e) => handleInputChange('x', parseFloat(e.target.value))}
            />
                </PropertyRow>
                <PropertyRow label="Y">
                    <PropertyInput
              type="number"
                    value={Math.round(obj.y)}
              onChange={(e) => handleInputChange('y', parseFloat(e.target.value))}
            />
                </PropertyRow>
          </div>
        </Section>
        
        {(obj.type === 'component' || obj.type === 'symbol') && (
            <Section title="Rotation">
                 <PropertyRow label="Angle (deg)">
                    <PropertyInput
            type="number"
            value={obj.rotation || 0}
            onChange={(e) => handleInputChange('rotation', parseFloat(e.target.value))}
            step="90"
                    />
                </PropertyRow>
            </Section>
      )}

      {obj.type === 'component' && (
             <Section title="Attributes">
                <PropertyRow label="Reference">
                    <PropertyInput
              type="text"
              value={obj.reference || ''}
              onChange={(e) => handleInputChange('reference', e.target.value)}
            />
                </PropertyRow>
                <PropertyRow label="Value">
                    <PropertyInput
              type="text"
              value={obj.value || ''}
              onChange={(e) => handleInputChange('value', e.target.value)}
            />
                </PropertyRow>
             </Section>
      )}

        {(obj.type === 'wire' || obj.type === 'net_label') && (
             <Section title="Connectivity">
                <PropertyRow label="Net Name">
                    <PropertyInput
            type="text"
            value={obj.netName || ''}
            onChange={(e) => handleInputChange('netName', e.target.value)}
                    />
                </PropertyRow>
             </Section>
        )}

        {obj.type === 'text' && (
             <Section title="Text Properties">
                <PropertyRow label="Content">
                    <PropertyInput
                        type="text"
                        value={obj.text || ''}
                        onChange={(e) => handleInputChange('text', e.target.value)}
                    />
                </PropertyRow>
                 <PropertyRow label="Font Size">
                    <PropertyInput
                        type="number"
                        value={obj.fontSize || 12}
                        onChange={(e) => handleInputChange('fontSize', parseFloat(e.target.value))}
                    />
                </PropertyRow>
             </Section>
        )}
      </div>
    </>
  );

  const renderComponentDetails = (component: ComponentResponse) => (
      <>
        <div className="pb-4">
            <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-12 h-12 bg-background rounded-lg flex items-center justify-center">
                    <Package className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-text-primary truncate">{component.name}</h4>
                    <p className="text-sm text-text-secondary">{component.reference_prefix}</p>
                </div>
            </div>
        </div>

        <div className="space-y-4">
            <Section title="Details">
                <PropertyRow label="Library">
                    <div className="px-3 py-1.5 bg-background rounded-md text-sm text-text-primary">{component.library_name}</div>
                </PropertyRow>
                {component.description && (
                     <PropertyRow label="Description">
                        <p className="text-sm text-text-secondary">{component.description}</p>
                    </PropertyRow>
                )}
            </Section>

            {component.properties && Object.keys(component.properties).length > 0 && (
                <Section title="Component Properties">
                    {Object.entries(component.properties).map(([key, value]) => (
                        <PropertyRow label={key.replace(/_/g, ' ')} key={key}>
                           <div className="px-3 py-1.5 bg-background rounded-md text-sm text-text-primary">{String(value)}</div>
                        </PropertyRow>
                    ))}
                </Section>
            )}

            {(component.manufacturer_part_number || component.datasheet_url) && (
                 <Section title="Manufacturer Info">
                    {component.manufacturer_part_number && (
                         <PropertyRow label="Part Number">
                            <div className="flex items-center">
                                <p className="flex-1 text-sm text-text-secondary truncate">{component.manufacturer_part_number}</p>
                                <button onClick={() => navigator.clipboard.writeText(component.manufacturer_part_number!)} className="p-1 text-text-tertiary hover:text-text-primary"><Copy className="w-3.5 h-3.5"/></button>
                            </div>
                        </PropertyRow>
                    )}
                     {component.datasheet_url && (
                        <PropertyRow label="Datasheet">
                            <a href={component.datasheet_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-primary hover:underline">
                                <ExternalLink className="w-4 h-4" />
                                <span>Open Datasheet</span>
                            </a>
                        </PropertyRow>
                    )}
                 </Section>
            )}
      </div>
      </>
  );

  const renderEmptyState = () => (
    <div className="flex flex-col items-center justify-center h-full text-center text-text-tertiary">
      <Package className="w-12 h-12 mb-4" />
      <h4 className="font-semibold text-text-secondary">Properties</h4>
      <p className="text-sm">Select an object on the canvas to see its properties.</p>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-panel text-text-primary w-64 border-l border-border-primary">
      <div className="flex-shrink-0 p-4 border-b border-border-primary">
        <h3 className="font-semibold">Properties</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {selectedObject ? renderObjectProperties(selectedObject) : 
         selectedComponent ? renderComponentDetails(selectedComponent) :
         renderEmptyState()}
      </div>

      {selectedObject && (
        <div className="p-4 border-t border-border-primary space-y-2">
            <button
                onClick={() => onDuplicateObject?.(selectedObject.id)}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 border border-border-secondary text-sm rounded-md hover:bg-border-primary"
            >
                <Copy className="w-4 h-4"/>
                Duplicate
            </button>
            <button
                onClick={() => onDeleteObject?.(selectedObject.id)}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 bg-red-800/50 text-red-300 text-sm rounded-md hover:bg-red-800/80"
            >
                <Trash2 className="w-4 h-4"/>
                Delete Object
            </button>
        </div>
      )}
    </div>
  );
};
