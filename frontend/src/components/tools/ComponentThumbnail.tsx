import React, { useState, useEffect } from 'react';
import { Package, Cpu, Zap } from 'lucide-react';
import type { ComponentResponse } from '../../types/api';
import { SymbolThumbnail } from './SymbolThumbnail';
import { resolveSymbolForRendering, isExtendedSymbol } from '../../utils/symbolResolver';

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

// Hook to resolve extended symbols
const useResolvedSymbol = (component: ComponentResponse) => {
  const [resolvedComponent, setResolvedComponent] = useState<ComponentResponse>(component);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const resolveSymbol = async () => {
      if (isExtendedSymbol(component)) {
        setLoading(true);
        try {
          const resolved = await resolveSymbolForRendering(component);
          setResolvedComponent(resolved);
        } catch (error) {
          console.error('Failed to resolve symbol:', error);
          setResolvedComponent(component);
        } finally {
          setLoading(false);
        }
      } else {
        setResolvedComponent(component);
      }
    };

    resolveSymbol();
  }, [component]);

  return { resolvedComponent, loading };
};

export const ComponentThumbnail: React.FC<ComponentThumbnailProps> = ({
  component,
  width = 88,
  height = 88,
  className = ''
}) => {
  const { resolvedComponent, loading } = useResolvedSymbol(component);
  
  // If we're loading the resolved symbol, show loading state
  if (loading) {
    return (
      <div className={`flex items-center justify-center ${className}`} style={{ width, height }}>
        <div className="w-4 h-4 border-2 border-text-tertiary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  // Try to render the resolved symbol
  if (resolvedComponent.symbol_data) {
    try {
      const symbolThumbnail = (
        <SymbolThumbnail 
          component={resolvedComponent} 
          width={width} 
          height={height}
          className={className}
        />
      );
      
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