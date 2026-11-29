import { createRoot } from 'react-dom/client';

import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';

import { registerPwa } from '@/lib/pwa';

import './index.css';

registerPwa();

// iPhones ignore user-scalable=no, so pinch gestures are stopped here too.
for (const name of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(name, (event) => event.preventDefault());
document.addEventListener('touchmove', (event) => { if (event.touches.length > 1) event.preventDefault(); }, { passive: false });


createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
