import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { AccessLockGate } from './components/AccessLockGate.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './index.css';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateSW(true);
  }
});

function ViewportSync() {
  React.useEffect(() => {
    const setViewportVars = () => {
      const vv = window.visualViewport;
      const height = vv?.height ?? window.innerHeight;
      const width = vv?.width ?? window.innerWidth;
      const shortSide = Math.min(width, height);

      document.documentElement.style.setProperty('--app-height', `${height}px`);
      document.documentElement.style.setProperty('--app-width', `${width}px`);
      document.documentElement.style.setProperty('--app-short-side', `${shortSide}px`);
    };

    setViewportVars();
    window.addEventListener('resize', setViewportVars);
    window.visualViewport?.addEventListener('resize', setViewportVars);
    window.addEventListener('orientationchange', setViewportVars);

    return () => {
      window.removeEventListener('resize', setViewportVars);
      window.visualViewport?.removeEventListener('resize', setViewportVars);
      window.removeEventListener('orientationchange', setViewportVars);
    };
  }, []);

  return null;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ViewportSync />
    <BrowserRouter>
      <AccessLockGate>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AccessLockGate>
    </BrowserRouter>
  </React.StrictMode>
);
