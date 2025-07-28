import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { CanvasObject } from '../../types/canvas';
import { useCanvasStore } from '../../stores/canvasStore';

interface ComponentPropertiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  component: CanvasObject | null;
}

export const ComponentPropertiesModal: React.FC<ComponentPropertiesModalProps> = ({
  isOpen,
  onClose,
  component
}) => {
  const updateObject = useCanvasStore((state) => state.updateObject);
  
  // Form state - initialize with component values
  const [reference, setReference] = useState('');
  const [value, setValue] = useState('');
  const [footprint, setFootprint] = useState('');
  const [datasheet, setDatasheet] = useState('');
  const [angle, setAngle] = useState(0);
  const [mirror, setMirror] = useState<'not_mirrored' | 'horizontal' | 'vertical'>('not_mirrored');
  const [showPinNames, setShowPinNames] = useState(true);
  const [showPinNumbers, setShowPinNumbers] = useState(false);
  
  // Reset form when component changes
  useEffect(() => {
    if (component) {
      setReference(component.reference || '');
      setValue(component.value || '');
      setFootprint(component.footprint || '');
      setDatasheet(component.datasheet || '');
      setAngle(component.rotation || 0);
      setMirror(component.mirror || 'not_mirrored');
      setShowPinNames(component.showPinNames !== false);
      setShowPinNumbers(component.showPinNumbers === true);
    }
  }, [component]);

  const handleSave = () => {
    if (component) {
      updateObject(component.id, {
        reference,
        value,
        footprint,
        datasheet,
        rotation: angle,
        mirror,
        showPinNames,
        showPinNumbers,
      });
    }
    onClose();
  };

  const handleCancel = () => {
    onClose();
  };

  if (!isOpen || !component) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black bg-opacity-50" 
        onClick={handleCancel}
      />
      
      {/* Modal */}
      <div className="relative bg-panel rounded-lg shadow-xl w-[600px] max-w-full max-h-[90vh] overflow-hidden border border-border-primary">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-primary">
          <h2 className="text-xl font-semibold text-text-primary">Component Properties</h2>
          <button
            onClick={handleCancel}
            className="p-1 hover:bg-border-primary rounded transition-colors"
          >
            <X className="w-5 h-5 text-text-tertiary" />
          </button>
        </div>
        
        {/* Content */}
        <div className="px-6 py-4 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Tabs */}
          <div className="flex border-b border-border-primary mb-4">
            <button className="px-4 py-2 text-sm font-medium text-primary border-b-2 border-primary">
              General
            </button>
            <button className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary">
              Alternate Pin Assignments
            </button>
          </div>
          
          {/* Fields Section */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-text-primary mb-3">Fields</h3>
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-primary">
                  <th className="text-left py-2 px-3 text-sm font-medium text-text-primary">Name</th>
                  <th className="text-left py-2 px-3 text-sm font-medium text-text-primary">Value</th>
                  <th className="text-center py-2 px-3 text-sm font-medium text-text-primary">Show</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border-secondary">
                  <td className="py-2 px-3 text-sm text-text-secondary">Reference</td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      className="w-full px-2 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </td>
                  <td className="py-2 px-3 text-center">
                    <input type="checkbox" defaultChecked className="form-checkbox" />
                  </td>
                </tr>
                <tr className="border-b border-border-secondary">
                  <td className="py-2 px-3 text-sm text-text-secondary">Value</td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="w-full px-2 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </td>
                  <td className="py-2 px-3 text-center">
                    <input type="checkbox" defaultChecked className="form-checkbox" />
                  </td>
                </tr>
                <tr className="border-b border-border-secondary">
                  <td className="py-2 px-3 text-sm text-text-secondary">Footprint</td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={footprint}
                      onChange={(e) => setFootprint(e.target.value)}
                      className="w-full px-2 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Browse footprints..."
                    />
                  </td>
                  <td className="py-2 px-3 text-center">
                    <input type="checkbox" defaultChecked className="form-checkbox" />
                  </td>
                </tr>
                <tr className="border-b border-border-secondary">
                  <td className="py-2 px-3 text-sm text-text-secondary">Datasheet</td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={datasheet}
                      onChange={(e) => setDatasheet(e.target.value)}
                      className="w-full px-2 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="URL or file path..."
                    />
                  </td>
                  <td className="py-2 px-3 text-center">
                    <input type="checkbox" defaultChecked className="form-checkbox" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          
          {/* General Section */}
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-text-primary mb-3">General</h3>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-text-secondary mb-1">Unit:</label>
                  <select className="w-full px-3 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary">
                    <option>Unit 1</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm text-text-secondary mb-1">Angle:</label>
                  <input
                    type="number"
                    value={angle}
                    onChange={(e) => setAngle(Number(e.target.value))}
                    step="90"
                    className="w-full px-3 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-text-secondary mb-1">Mirror:</label>
                  <select 
                    value={mirror}
                    onChange={(e) => setMirror(e.target.value as 'not_mirrored' | 'horizontal' | 'vertical')}
                    className="w-full px-3 py-1 text-sm border border-border-primary bg-background text-text-primary rounded focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="not_mirrored">Not mirrored</option>
                    <option value="horizontal">Horizontal</option>
                    <option value="vertical">Vertical</option>
                  </select>
                </div>
                
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={showPinNumbers}
                      onChange={(e) => setShowPinNumbers(e.target.checked)}
                      className="mr-2"
                    />
                    <span className="text-sm text-text-primary">Show pin numbers</span>
                  </label>
                  
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={showPinNames}
                      onChange={(e) => setShowPinNames(e.target.checked)}
                      className="mr-2"
                    />
                    <span className="text-sm text-text-primary">Show pin names</span>
                  </label>
                </div>
              </div>
            </div>
            
            <div>
              <h3 className="text-sm font-medium text-text-primary mb-3">Attributes</h3>
              
              <div className="space-y-2">
                <label className="flex items-center">
                  <input type="checkbox" className="mr-2" />
                  <span className="text-sm text-text-primary">Exclude from simulation</span>
                </label>
                
                <label className="flex items-center">
                  <input type="checkbox" className="mr-2" />
                  <span className="text-sm text-text-primary">Exclude from bill of materials</span>
                </label>
                
                <label className="flex items-center">
                  <input type="checkbox" className="mr-2" />
                  <span className="text-sm text-text-primary">Exclude from board</span>
                </label>
                
                <label className="flex items-center">
                  <input type="checkbox" className="mr-2" />
                  <span className="text-sm text-text-primary">Do not populate</span>
                </label>
              </div>
              
              <div className="mt-6 space-y-3">
                <button className="w-full px-4 py-2 text-sm text-text-secondary bg-background border border-border-primary rounded hover:bg-border-primary hover:text-text-primary transition-colors">
                  Update Symbol from Library...
                </button>
                
                <button className="w-full px-4 py-2 text-sm text-text-secondary bg-background border border-border-primary rounded hover:bg-border-primary hover:text-text-primary transition-colors">
                  Change Symbol...
                </button>
                
                <button className="w-full px-4 py-2 text-sm text-text-secondary bg-background border border-border-primary rounded hover:bg-border-primary hover:text-text-primary transition-colors">
                  Edit Symbol...
                </button>
                
                <button className="w-full px-4 py-2 text-sm text-text-secondary bg-background border border-border-primary rounded hover:bg-border-primary hover:text-text-primary transition-colors">
                  Edit Library Symbol...
                </button>
              </div>
            </div>
          </div>
          
          {/* Library Link */}
          <div className="mt-6 pt-4 border-t border-border-primary">
            <div className="flex items-center justify-between">
              <span className="text-sm text-text-secondary">Library link: {component.componentData?.library_name}:{component.componentData?.symbol_name}</span>
              <button className="px-4 py-1 text-sm text-text-secondary bg-background border border-border-primary rounded hover:bg-border-primary hover:text-text-primary transition-colors">
                Simulation Model...
              </button>
            </div>
          </div>
        </div>
        
        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-border-primary bg-background">
          <button
            onClick={handleCancel}
            className="px-4 py-2 text-sm font-medium text-text-secondary bg-background border border-border-primary rounded-md hover:bg-border-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary mr-3"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium text-white bg-primary border border-transparent rounded-md hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
