import React from 'react';
import { Package, Cpu, Zap } from 'lucide-react';
import type { ComponentResponse } from '../../types/api';
import { SymbolThumbnail } from './SymbolThumbnail';

interface ComponentThumbnailProps {
  component: ComponentResponse;
  width?: number;
  height?: number;
  className?: string;
}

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

export const ComponentThumbnail: React.FC<ComponentThumbnailProps> = ({
  component,
  width = 88,
  height = 88,
  className = ''
}) => {
  // Try to render the symbol first
  if (component.symbol_data) {
    const symbolThumbnail = (
      <SymbolThumbnail 
        component={component} 
        width={width} 
        height={height}
        className={className}
      />
    );
    
    // If symbol can be parsed, return it, otherwise fall back to icon
    try {
      return symbolThumbnail || (
        <div className={`flex items-center justify-center ${className}`} style={{ width, height }}>
          {getTypeIcon(component.component_type)}
        </div>
      );
    } catch {
      return (
        <div className={`flex items-center justify-center ${className}`} style={{ width, height }}>
          {getTypeIcon(component.component_type)}
        </div>
      );
    }
  }
  
  // No symbol data, show icon
  return (
    <div className={`flex items-center justify-center ${className}`} style={{ width, height }}>
      {getTypeIcon(component.component_type)}
    </div>
  );
};