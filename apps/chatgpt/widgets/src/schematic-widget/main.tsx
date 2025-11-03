import React from 'react';
import ReactDOM from 'react-dom/client';
import { SchematicWidget } from './SchematicWidget';
import './styles.css';

// Declare window.openai types (Apps SDK)
declare global {
  interface Window {
    openai?: {
      toolOutput?: any;
      toolInput?: any;
      theme?: 'light' | 'dark';
    };
  }
}

// Get canvas data from window.openai.toolOutput (Apps SDK pattern)
const getCanvasData = () => {
  // Primary: Read from Apps SDK window.openai.toolOutput
  if (window.openai?.toolOutput) {
    console.log('Loading canvas from window.openai.toolOutput');
    return window.openai.toolOutput;
  }
  
  // Fallback: URL params (for standalone testing)
  const params = new URLSearchParams(window.location.search);
  const dataParam = params.get('data');
  
  if (dataParam) {
    try {
      console.log('Loading canvas from URL parameter');
      return JSON.parse(decodeURIComponent(dataParam));
    } catch (e) {
      console.error('Failed to parse data param:', e);
    }
  }
  
  // Default empty canvas
  console.log('No data source found, using empty canvas');
  return {
    objects: [],
    metadata: {
      title: 'Empty Schematic',
      page_size: 'A4'
    }
  };
};

const canvasData = getCanvasData();
console.log('Canvas data loaded:', canvasData);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SchematicWidget canvasData={canvasData} />
  </React.StrictMode>,
);
