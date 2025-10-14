import React from 'react';
import ReactDOM from 'react-dom/client';
import { SchematicWidget } from './SchematicWidget';
import './styles.css';

// Get canvas data from URL params or window object
const getCanvasData = () => {
  const params = new URLSearchParams(window.location.search);
  const dataParam = params.get('data');
  
  if (dataParam) {
    try {
      return JSON.parse(decodeURIComponent(dataParam));
    } catch (e) {
      console.error('Failed to parse data param:', e);
    }
  }
  
  // Fallback to window object (for embedded widgets)
  if ((window as any).canvasData) {
    return (window as any).canvasData;
  }
  
  // Default empty canvas
  return {
    objects: [],
    metadata: {
      title: 'Empty Schematic',
      page_size: 'A4'
    }
  };
};

const canvasData = getCanvasData();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SchematicWidget canvasData={canvasData} />
  </React.StrictMode>,
);

