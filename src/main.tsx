import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import { PwaStatusBanner } from './components/PwaStatusBanner.tsx';
import { I18nProvider } from './contexts/I18nContext.tsx';
import { installChunkRecoveryHandler } from './utils/pwaRecovery.ts';
import {
  applyA11yPreferencesToDocument,
  loadA11yPreferences,
} from './utils/a11yPreferences.ts';
import './index.css';

installChunkRecoveryHandler();
applyA11yPreferencesToDocument(loadA11yPreferences());

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <I18nProvider>
      <App />
      <PwaStatusBanner />
    </I18nProvider>
  </AppErrorBoundary>
);
