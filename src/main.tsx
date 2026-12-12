import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './lib/auth';
import { setupApiTelemetryInterceptor } from './lib/apiInterceptor';
import './index.css';

// Initialize global user identity interceptor for telemetry and real cost metering
try {
  setupApiTelemetryInterceptor();
} catch (e) {
  console.warn("Telemetry interceptor skipped:", e);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
);

