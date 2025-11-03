import React from 'react';
import ReactDOM from 'react-dom/client';
import { SymbolWidget } from './SymbolWidget';
import '../schematic-widget/styles.css';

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

const getCanvasData = () => {
  // Primary: Read from Apps SDK window.openai.toolOutput
  if (window.openai?.toolOutput) {
    console.log('Loading symbol from window.openai.toolOutput');
    return window.openai.toolOutput;
  }
  
  // Fallback: URL params (for standalone testing)
  const params = new URLSearchParams(window.location.search);
  const dataParam = params.get('data');
  
  if (dataParam) {
    try {
      console.log('Loading symbol from URL parameter');
      return JSON.parse(decodeURIComponent(dataParam));
    } catch (e) {
      console.error('Failed to parse data param:', e);
    }
  }
  
  // Default empty symbol
  console.log('No data source found, using empty symbol');
  return {
    units: [],
    properties: {
      Reference: 'U',
      Value: 'Symbol'
    }
  };
};

const canvasData = getCanvasData();
console.log('Symbol data loaded:', canvasData);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SymbolWidget canvasData={canvasData} />
  </React.StrictMode>,
);
