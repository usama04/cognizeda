import React, { useEffect, useState } from 'react';
import { Canvas } from './canvas/Canvas';
import { Toolbar } from './toolbar/Toolbar';

export const SchematicEditor: React.FC = () => {
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    const updateDimensions = () => {
      const container = document.getElementById('canvas-container');
      if (container) {
        setDimensions({
          width: container.clientWidth,
          height: container.clientHeight,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Toolbar */}
      <Toolbar />
      
      {/* Main editor area */}
      <div className="flex-1 flex">
        {/* Left sidebar - Component library (placeholder) */}
        <div className="w-64 bg-white border-r border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Components</h3>
          <div className="text-sm text-gray-500">
            Component library will be here
          </div>
        </div>

        {/* Canvas area */}
        <div id="canvas-container" className="flex-1 relative">
          <Canvas width={dimensions.width} height={dimensions.height} />
        </div>

        {/* Right sidebar - Properties (placeholder) */}
        <div className="w-64 bg-white border-l border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Properties</h3>
          <div className="text-sm text-gray-500">
            Object properties will be here
          </div>
        </div>
      </div>

      {/* Status bar */}
      <div className="h-8 bg-gray-100 border-t border-gray-200 px-4 flex items-center text-sm text-gray-600">
        <span>Ready</span>
        <div className="ml-auto">
          <span className="mr-4">Grid: 10mm</span>
          <span>Cursor: 0, 0</span>
        </div>
      </div>
    </div>
  );
}; 