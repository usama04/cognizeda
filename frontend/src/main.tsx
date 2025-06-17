import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/button-fixes.css'
import App from './App.tsx'

// Ensure root element takes full viewport
const rootElement = document.getElementById('root')!;
rootElement.style.height = '100vh';

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
