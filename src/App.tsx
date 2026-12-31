import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './components/PublicLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { usePublicSchoolData } from './hooks/usePublicSchoolData';
import { HomePage } from './pages/public/HomePage';
import {
  BeritaDetailPage,
  BeritaPage,
  GaleriPage,
  GuruPage,
  KontakPage,
  PerpustakaanPage,
  PrestasiPage,
  ProfilPage,
} from './pages/public/PublicPages';
import { PpdbOnlinePage } from './pages/public/PpdbOnlinePage';
import { PortalLoginPage } from './pages/auth/PortalLoginPage';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { KepalaSekolahDashboard } from './pages/dashboards/KepalaSekolahDashboard';
import { GuruDashboard } from './pages/dashboards/GuruDashboard';
import { SiswaDashboard } from './pages/dashboards/SiswaDashboard';
import { OrangTuaDashboard } from './pages/dashboards/OrangTuaDashboard';
import { UserRole } from './types/school';

function PublicRoutes() {
  const { settings, teachers, news, announcements, books, albums, galleryItems } =
    usePublicSchoolData();

  return (
    <PublicLayout settings={settings}>
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              settings={settings}
              news={news}
              announcements={announcements}
              galleryItems={galleryItems}
            />
          }
        />
        <Route path="/profil" element={<ProfilPage settings={settings} />} />
        <Route path="/guru" element={<GuruPage teachers={teachers} />} />
        <Route path="/berita" element={<BeritaPage news={news} />} />
        <Route path="/berita/:id" element={<BeritaDetailPage news={news} />} />
        <Route path="/prestasi" element={<PrestasiPage />} />
        <Route
          path="/galeri"
          element={<GaleriPage albums={albums} galleryItems={galleryItems} />}
        />
        <Route path="/ppdb" element={<PpdbOnlinePage settings={settings} />} />
        <Route path="/perpustakaan" element={<PerpustakaanPage books={books} />} />
        <Route path="/kontak" element={<KontakPage settings={settings} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PublicLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* 5 Separate Login Portals (NO self-registration) */}
            <Route path="/login/admin" element={<PortalLoginPage role={UserRole.ADMIN} />} />
            <Route
              path="/login/kepala-sekolah"
              element={<PortalLoginPage role={UserRole.KEPALA_SEKOLAH} />}
            />
            <Route path="/login/guru" element={<PortalLoginPage role={UserRole.GURU} />} />
            <Route path="/login/siswa" element={<PortalLoginPage role={UserRole.SISWA} />} />
            <Route
              path="/login/orang-tua"
              element={<PortalLoginPage role={UserRole.ORANG_TUA} />}
            />

            {/* 5 Role-Protected Internal Dashboards */}
            <Route
              path="/dashboard/admin"
              element={
                <ProtectedRoute allowedRole={UserRole.ADMIN}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/kepala-sekolah"
              element={
                <ProtectedRoute allowedRole={UserRole.KEPALA_SEKOLAH}>
                  <KepalaSekolahDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/guru"
              element={
                <ProtectedRoute allowedRole={UserRole.GURU}>
                  <GuruDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/siswa"
              element={
                <ProtectedRoute allowedRole={UserRole.SISWA}>
                  <SiswaDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/orang-tua"
              element={
                <ProtectedRoute allowedRole={UserRole.ORANG_TUA}>
                  <OrangTuaDashboard />
                </ProtectedRoute>
              }
            />

            {/* 9 Public School Routes */}
            <Route path="/*" element={<PublicRoutes />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
