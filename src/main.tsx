import { Capacitor } from '@capacitor/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startNative } from './native/boot';
import { settleStalePositions } from './store';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { startTextScale } from './ui/textScale';
import './styles.css';

void settleStalePositions();
if (Capacitor.isNativePlatform()) void startNative();
startTextScale();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
