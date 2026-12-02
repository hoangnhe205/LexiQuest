import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { PwaStatusBanner } from './components/PwaStatusBanner.tsx';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Bỏ qua nếu trình duyệt chặn Service Worker (VD: chế độ ẩn danh)
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <PwaStatusBanner />
  </>
);