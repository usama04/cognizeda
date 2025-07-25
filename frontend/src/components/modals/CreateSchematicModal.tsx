import React, { useState } from 'react';
import { X, FileText } from 'lucide-react';
import type { SchematicCreate, ProjectResponse, SchematicResponse } from '../../types/api';
import { schematicApi } from '../../api/services';

interface CreateSchematicModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectResponse;
  onSchematicCreated: (schematic: SchematicResponse) => void;
}

export const CreateSchematicModal: React.FC<CreateSchematicModalProps> = ({ 
  isOpen, 
  onClose, 
  project,
  onSchematicCreated 
}) => {
  const [formData, setFormData] = useState<SchematicCreate>({
    name: '',
    description: '',
    project_id: project.id,
    sheet_number: 1,
    page_size: 'A4',
    orientation: 'landscape'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInputChange = (field: keyof SchematicCreate, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      setError('Schematic name is required');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const schematic = await schematicApi.create(formData);
      onSchematicCreated(schematic);
      onClose();
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        project_id: project.id,
        sheet_number: 1,
        page_size: 'A4',
        orientation: 'landscape'
      });
    } catch (err) {
      console.error('Error creating schematic:', err);
      setError('Failed to create schematic. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
      setError(null);
    }
  };

  // Handle escape key
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, loading]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-panel rounded-lg w-full max-w-md border border-border-primary">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-border-primary">
          <div className="flex items-center">
            <div className="w-10 h-10 bg-blue-900/20 rounded-lg flex items-center justify-center mr-3">
              <FileText className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">New Schematic</h2>
              <p className="text-sm text-text-secondary">Create a new schematic in {project.name}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="p-2 text-text-tertiary hover:text-text-primary hover:bg-border-primary rounded-full transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6">
          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {/* Schematic Name */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-text-primary mb-2">
              Schematic Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              className="w-full px-3 py-2 border border-border-primary bg-background text-text-primary rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter schematic name"
              disabled={loading}
              required
            />
          </div>

          {/* Description */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-text-primary mb-2">
              Description
            </label>
            <textarea
              value={formData.description || ''}
              onChange={(e) => handleInputChange('description', e.target.value)}
              className="w-full px-3 py-2 border border-border-primary bg-background text-text-primary rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Optional description"
              rows={3}
              disabled={loading}
            />
          </div>

          {/* Sheet Number */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-text-primary mb-2">
              Sheet Number
            </label>
            <input
              type="number"
              value={formData.sheet_number}
              onChange={(e) => handleInputChange('sheet_number', parseInt(e.target.value) || 1)}
              className="w-full px-3 py-2 border border-border-primary bg-background text-text-primary rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              min="1"
              disabled={loading}
            />
          </div>

          {/* Page Size and Orientation */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Page Size
              </label>
              <select
                value={formData.page_size}
                onChange={(e) => handleInputChange('page_size', e.target.value)}
                className="w-full px-3 py-2 border border-border-primary bg-background text-text-primary rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={loading}
              >
                <option value="A4">A4</option>
                <option value="A3">A3</option>
                <option value="A2">A2</option>
                <option value="A1">A1</option>
                <option value="A0">A0</option>
                <option value="Letter">Letter</option>
                <option value="Legal">Legal</option>
                <option value="Tabloid">Tabloid</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary mb-2">
                Orientation
              </label>
              <select
                value={formData.orientation}
                onChange={(e) => handleInputChange('orientation', e.target.value)}
                className="w-full px-3 py-2 border border-border-primary bg-background text-text-primary rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={loading}
              >
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="flex-1 px-4 py-2 border border-border-primary text-text-secondary bg-background rounded-md hover:bg-border-primary transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.name.trim()}
              className="flex-1 px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                  Creating...
                </div>
              ) : (
                'Create Schematic'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
