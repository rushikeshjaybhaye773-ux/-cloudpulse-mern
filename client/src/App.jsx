import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { ServicesPage } from './pages/ServicesPage';
import { ServiceFormPage } from './pages/ServiceFormPage';
import { ServiceDetailsPage } from './pages/ServiceDetailsPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { IncidentDetailsPage } from './pages/IncidentDetailsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';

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
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
