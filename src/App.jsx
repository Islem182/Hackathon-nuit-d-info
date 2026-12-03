import { lazy, Suspense } from 'react';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import { SmoothScroll } from './components/layout/SmoothScroll';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { Loading, Notice } from './components/ui/States';
import { ToastProvider } from './components/ui/Toast';
import { DataProvider, useData } from './services/DataContext';
import { SpotProvider } from './services/SpotContext';
import Hero from './sections/Hero';

// Below-the-fold sections are code-split for a faster first paint.
const Conditions = lazy(() => import('./sections/Conditions'));
const Spots = lazy(() => import('./sections/Spots'));
const Sessions = lazy(() => import('./sections/Sessions'));
const Report = lazy(() => import('./sections/Report'));
const Dashboard = lazy(() => import('./sections/Dashboard'));
const Mission = lazy(() => import('./sections/Mission'));

function Lazy({ children, minHeight = 600 }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div style={{ minHeight }}><Loading /></div>}>{children}</Suspense>
    </ErrorBoundary>
  );
}

function StorageWarning() {
  const { error } = useData();
  if (!error) return null;
  return (
    <div className="container" style={{ position: 'fixed', bottom: 16, left: 0, right: 0, zIndex: 150 }}>
      <Notice icon="alert"><strong>Storage problem:</strong> {error.message}</Notice>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <DataProvider>
        <SpotProvider>
          <SmoothScroll>
            <a href="#conditions" className="sr-only">Skip to content</a>
            <Navbar />
            <main>
              <Hero />
              <Lazy><Conditions /></Lazy>
              <Lazy><Spots /></Lazy>
              <Lazy><Sessions /></Lazy>
              <Lazy><Report /></Lazy>
              <Lazy><Dashboard /></Lazy>
              <Lazy><Mission /></Lazy>
            </main>
            <Footer />
            <StorageWarning />
          </SmoothScroll>
        </SpotProvider>
      </DataProvider>
    </ToastProvider>
  );
}
