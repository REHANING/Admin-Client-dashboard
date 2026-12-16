import { StrictMode } from 'react';
// Error monitoring first, so errors during start-up are caught too (off unless VITE_SENTRY_DSN is set).
import { initSentry } from './monitoring/sentry';
import AppErrorBoundary from './components/AppErrorBoundary';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { SiteProvider } from './context/SiteContext';
import { CheckoutProvider } from './context/CheckoutContext';
import { ToastProvider } from './context/ToastContext';
import { ConsentProvider } from './context/ConsentContext';
import CookieBanner from './components/privacy/CookieBanner';
// Self-hosted fonts (GDPR: no requests to Google Fonts before consent)
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import './index.css';

initSentry();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <SiteProvider>
          <ConsentProvider>
            <AuthProvider>
              <CheckoutProvider>
                <AppErrorBoundary>
                  <App />
                </AppErrorBoundary>
                <CookieBanner />
              </CheckoutProvider>
            </AuthProvider>
          </ConsentProvider>
        </SiteProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
