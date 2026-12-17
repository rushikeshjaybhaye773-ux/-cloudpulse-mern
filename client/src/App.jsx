import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { SkeletonTable } from './components/Skeleton';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then(({ LandingPage }) => ({ default: LandingPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then(({ LoginPage }) => ({ default: LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then(({ RegisterPage }) => ({ default: RegisterPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then(({ DashboardPage }) => ({ default: DashboardPage }))
);
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then(({ ServicesPage }) => ({ default: ServicesPage }))
);
const ServiceFormPage = lazy(() =>
  import('./pages/ServiceFormPage').then(({ ServiceFormPage }) => ({ default: ServiceFormPage }))
);
const ServiceDetailsPage = lazy(() =>
  import('./pages/ServiceDetailsPage').then(({ ServiceDetailsPage }) => ({ default: ServiceDetailsPage }))
);
const IncidentsPage = lazy(() =>
  import('./pages/IncidentsPage').then(({ IncidentsPage }) => ({ default: IncidentsPage }))
);
const IncidentDetailsPage = lazy(() =>
  import('./pages/IncidentDetailsPage').then(({ IncidentDetailsPage }) => ({ default: IncidentDetailsPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then(({ AnalyticsPage }) => ({ default: AnalyticsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then(({ SettingsPage }) => ({ default: SettingsPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then(({ NotFoundPage }) => ({ default: NotFoundPage }))
);

const withLayout = (element) => (
  <ProtectedRoute>
    <Layout>{element}</Layout>
  </ProtectedRoute>
);

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<div className="p-6"><SkeletonTable rows={5} /></div>}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/dashboard" element={withLayout(<DashboardPage />)} />
                <Route path="/services" element={withLayout(<ServicesPage />)} />
                <Route path="/services/new" element={withLayout(<ServiceFormPage />)} />
                <Route path="/services/:id/edit" element={withLayout(<ServiceFormPage />)} />
                <Route path="/services/:id" element={withLayout(<ServiceDetailsPage />)} />
                <Route path="/incidents" element={withLayout(<IncidentsPage />)} />
                <Route path="/incidents/:id" element={withLayout(<IncidentDetailsPage />)} />
                <Route path="/analytics" element={withLayout(<AnalyticsPage />)} />
                <Route path="/settings" element={withLayout(<SettingsPage />)} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
