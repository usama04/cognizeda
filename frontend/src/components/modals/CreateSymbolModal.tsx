import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ProjectResponse, ComponentResponse } from '../../types/api';
import { componentApi } from '../../api/services';

interface CreateSymbolModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectResponse;
  onSymbolCreated: (symbol: ComponentResponse) => void;
}

export const CreateSymbolModal: React.FC<CreateSymbolModalProps> = ({
  isOpen,
  onClose,
  project,
  onSymbolCreated,
}) => {
  const [formData, setFormData] = useState({
    name: '',
    symbol_name: '',
    reference_prefix: 'U',
    description: '',
    library_name: 'Custom',
    component_type: 'IC'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.symbol_name) return;

    setIsSubmitting(true);
    try {
      // Create a new component with empty symbol data
      const newComponent = await componentApi.create({
        ...formData,
        symbol_data: JSON.stringify({
          // Empty KiCad symbol structure
          pins: [],
          graphics: []
        }),
        properties: {
          project_id: project.id
        }
      });

      onSymbolCreated(newComponent);
      onClose();
      setFormData({
        name: '',
        symbol_name: '',
        reference_prefix: 'U',
        description: '',
        library_name: 'Custom',
        component_type: 'IC'
      });
    } catch (error) {
      console.error('Failed to create symbol:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Create New Symbol</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Symbol Name*
            </label>
            <input
              type="text"
              value={formData.symbol_name}
              onChange={(e) => setFormData({ ...formData, symbol_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., ATmega328P"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Display Name*
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., ATmega328P Microcontroller"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Reference Prefix
            </label>
            <select
              value={formData.reference_prefix}
              onChange={(e) => setFormData({ ...formData, reference_prefix: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="U">U - IC</option>
              <option value="R">R - Resistor</option>
              <option value="C">C - Capacitor</option>
              <option value="L">L - Inductor</option>
              <option value="D">D - Diode</option>
              <option value="Q">Q - Transistor</option>
              <option value="J">J - Connector</option>
              <option value="SW">SW - Switch</option>
              <option value="X">X - Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Component Type
            </label>
            <select
              value={formData.component_type}
              onChange={(e) => setFormData({ ...formData, component_type: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="IC">IC</option>
              <option value="Passive">Passive</option>
              <option value="Connector">Connector</option>
              <option value="Mechanical">Mechanical</option>
              <option value="Power">Power</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Library
            </label>
            <input
              type="text"
              value={formData.library_name}
              onChange={(e) => setFormData({ ...formData, library_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., Custom"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Optional description"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              disabled={isSubmitting || !formData.name || !formData.symbol_name}
            >
              {isSubmitting ? 'Creating...' : 'Create Symbol'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};