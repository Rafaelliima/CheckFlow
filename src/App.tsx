import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { useEffect } from 'react';
import Dashboard from './pages/Dashboard';
import AnalysisDetail from './pages/AnalysisDetail';
import DivergentSearch from './pages/DivergentSearch';
import { Toaster } from 'react-hot-toast';
import { DebugLogger } from './components/DebugLogger';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstallBanner } from './components/InstallBanner';
import { addDebugLog } from './lib/debug';
import { requestPersistentStorage } from './lib/db';

const router = createBrowserRouter([
  { path: '/', element: <Dashboard /> },
  { path: '/dashboard', element: <Navigate to="/" replace /> },
  { path: '/analysis/:id', element: <AnalysisDetail /> },
  { path: '/divergentes', element: <DivergentSearch /> },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default function App() {
  useEffect(() => {
    addDebugLog('info', 'Iniciando app em modo local');
    document.title = 'CheckFlow';
    requestPersistentStorage().then((persisted) => {
      addDebugLog('info', 'Status de armazenamento persistente', { persisted });
    });
  }, []);

  return (
    <div className="min-h-screen text-slate-100">
      <DebugLogger />
      <Toaster position="top-right" />
      <InstallBanner />
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </div>
  );
}
