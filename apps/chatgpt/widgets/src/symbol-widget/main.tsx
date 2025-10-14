import React from 'react';
import ReactDOM from 'react-dom/client';
import { SymbolWidget } from './SymbolWidget';
import '../schematic-widget/styles.css';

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
  
  if ((window as any).canvasData) {
    return (window as any).canvasData;
  }
  
  return {
    units: [],
    properties: {
      Reference: 'U',
      Value: 'Symbol'
    }
  };
};

const canvasData = getCanvasData();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SymbolWidget canvasData={canvasData} />
  </React.StrictMode>,
);

