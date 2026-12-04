import { lazy, Suspense, useEffect } from 'react';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import { SmoothScroll } from './components/layout/SmoothScroll';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { Loading, Notice } from './components/ui/States';
import { ToastProvider } from './components/ui/Toast';
import { DataProvider, useData } from './services/DataContext';
import { SpotProvider } from './services/SpotContext';
import { AuthProvider, useAuth } from './services/AuthContext';
import { navigate, usePathname } from './utils/route';
import Hero from './sections/Hero';

// Sign in / sign up + the BYTE / DETECTIVE human check (loaded only when signed out).
const AuthScreen = lazy(() => import('./auth/AuthScreen'));
const AUTH_PATHS = ['/signin', '/signup'];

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

function Splash() {
  return <div className="auth-splash"><Loading label="Checking your session…" /></div>;
}

/** Access gate: the app opens only once the server confirms a session (human check passed). */
function Gate() {
  const { status, user, error, refresh } = useAuth();
  const path = usePathname();
  const authed = status === 'authed';

  useEffect(() => {
    if (status === 'loading') return;
    if (authed && AUTH_PATHS.includes(path)) navigate('/', { replace: true });
    if (!authed && !AUTH_PATHS.includes(path)) navigate('/signin', { replace: true });
  }, [status, authed, path]);

  if (status === 'loading') return <Splash />;
  if (!authed) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<Splash />}>
          <AuthScreen serverError={status === 'error' ? error : null} onRetryServer={refresh} />
        </Suspense>
      </ErrorBoundary>
    );
  }
  // keyed by user: switching account reloads that account's on-device data
  return <OceanWatch key={user.id} userId={user.id} />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </ToastProvider>
  );
}

function OceanWatch({ userId }) {
  return (
    <DataProvider userId={userId}>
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
  );
}
