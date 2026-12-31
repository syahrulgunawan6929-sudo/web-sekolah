import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_META, UserRole } from '../types/school';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { authReady, profile } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7faf8] text-sm text-[#4a5d52]">
        Memverifikasi sesi dan hak akses...
      </div>
    );
  }

  if (!profile || profile.status !== 'active') {
    return <Navigate to={ROLE_META[allowedRole].loginPath} replace />;
  }

  if (profile.role !== allowedRole) {
    return <Navigate to={ROLE_META[profile.role].dashboardPath} replace />;
  }

  return <>{children}</>;
}
