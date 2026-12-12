import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { PwaStatusBanner } from './components/PwaStatusBanner.tsx';
import { installChunkRecoveryHandler } from './utils/pwaRecovery.ts';
import './index.css';

installChunkRecoveryHandler();

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <PwaStatusBanner />
  </>
);
