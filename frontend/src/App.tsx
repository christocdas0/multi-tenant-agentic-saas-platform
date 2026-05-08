import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAppSelector } from '@/store';
import AppLayout from '@/components/layout/AppLayout';
import LoginPage from '@/features/auth/LoginPage';
import RegisterPage from '@/features/auth/RegisterPage';
import DashboardPage from '@/features/dashboard/DashboardPage';
import ProductsPage from '@/features/products/ProductsPage';
import TenantsPage from '@/features/tenants/TenantsPage';
import AIAgentPage from '@/features/ai/AIAgentPage';
import UsersPage from '@/features/users/UsersPage';
import NotFoundPage from '@/pages/NotFoundPage';
import type { Role } from '@/types';

// ── Private route guard ────────────────────────────────────────────────────────
// Centralized auth guard for protected routes.
function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { token } = useAppSelector((s) => s.auth);
  return token ? <>{children}</> : <Navigate to="/login" replace />;
}

function RoleRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: Role[] }) {
  const role = useAppSelector((state) => state.auth.user?.role);
  return role && allowedRoles.includes(role) ? <>{children}</> : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* All protected routes share AppLayout (sidebar + topbar) */}
        <Route
          path="/"
          element={
            <PrivateRoute>
              <AppLayout />
            </PrivateRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route
            path="tenants"
            element={
              <RoleRoute allowedRoles={['platform_admin']}>
                <TenantsPage />
              </RoleRoute>
            }
          />
          <Route
            path="users"
            element={
              <RoleRoute allowedRoles={['platform_admin', 'tenant_admin']}>
                <UsersPage />
              </RoleRoute>
            }
          />
          <Route
            path="ai-agent"
            element={
              <RoleRoute allowedRoles={['platform_admin']}>
                <AIAgentPage />
              </RoleRoute>
            }
          />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
