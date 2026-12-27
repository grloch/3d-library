import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilo.css';

const inicio = await window.api.preferencias();
createRoot(document.getElementById('raiz')!).render(<StrictMode><App inicio={inicio} /></StrictMode>);
