import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import RequireAuth from './components/RequireAuth';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PeriodePage from './pages/PeriodePage';
import AdminPage from './pages/AdminPage';
import SiswaPage from './pages/SiswaPage';
import SiswaEditPage from './pages/SiswaEditPage';
import PreprocessingPage from './pages/PreprocessingPage';
import KMeansPage from './pages/KMeans/KMeansPage';
import ProfilingPage from './pages/Profiling/ProfilingPage';
import LaporanPage from './pages/Laporan/LaporanPage';
import PlaceholderPage from './components/domain/PlaceholderPage';

// Menu shell yang belum dibangun — semua protected, render PlaceholderPage.
const PLACEHOLDER_ROUTES = [
  { path: '/riwayat', title: 'Riwayat' },
];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Publik */}
          <Route path="/login" element={<LoginPage />} />

          {/* Terproteksi via RequireAuth — tanpa token => /login */}
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/periode" element={<PeriodePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/siswa" element={<SiswaPage />} />
              <Route path="/siswa/:id/edit" element={<SiswaEditPage />} />
              <Route path="/preprocessing" element={<PreprocessingPage />} />
              <Route path="/kmeans" element={<KMeansPage />} />
              <Route path="/profiling" element={<ProfilingPage />} />
              <Route path="/laporan" element={<LaporanPage />} />
              {PLACEHOLDER_ROUTES.map(({ path, title }) => (
                <Route key={path} path={path} element={<PlaceholderPage title={title} />} />
              ))}
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
