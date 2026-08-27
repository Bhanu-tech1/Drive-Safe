import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Guard against third-party CDN script and Emscripten worker asset rejections
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    if (
      event.reason &&
      (typeof event.reason.message === 'string' || typeof event.reason === 'string')
    ) {
      const msg = event.reason.message || String(event.reason);
      if (msg.includes('face_mesh') || msg.includes('packed_assets') || msg.includes('mediapipe')) {
        event.preventDefault();
        console.warn('Silently handled MediaPipe CDN asset load notice:', msg);
      }
    }
  });

  window.addEventListener('error', (event) => {
    const msg = event.message || '';
    if (msg.includes('face_mesh') || msg.includes('packed_assets') || msg.includes('mediapipe')) {
      event.preventDefault();
      console.warn('Handled MediaPipe error event:', msg);
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

