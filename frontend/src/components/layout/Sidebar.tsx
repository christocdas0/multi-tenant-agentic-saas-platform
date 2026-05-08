import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import { cn } from '@/utils/cn';
import {
  LayoutDashboard,
  Package,
  Building2,
  Users,
  Bot,
  Sparkles,
} from 'lucide-react';

// ── Sidebar ───────────────────────────────────────────────────────────────────
// Sidebar navigation with role-aware tenant management access.

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, labelKey: 'nav.dashboard' },
  { to: '/products', icon: Package, labelKey: 'nav.products' },
];

export default function Sidebar() {
  const { t } = useTranslation();
  const { user } = useAppSelector((s) => s.auth);

  return (
    <aside className="flex w-64 flex-col border-r bg-background px-4 py-6">
      {/* Logo */}
      <div className="mb-8 flex items-center gap-2 px-2">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
          <Bot className="h-6 w-6" />
          <Sparkles className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-background text-primary" />
        </div>
        <span className="font-bold text-lg">{t('appName')}</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {navItems.map(({ to, icon: Icon, labelKey }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )
            }
          >
            <Icon className="h-4 w-4" />
            {t(labelKey)}
          </NavLink>
        ))}

        {user?.role === 'platform_admin' && (
          <NavLink
            to="/ai-agent"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )
            }
          >
            <Bot className="h-4 w-4" />
            {t('nav.aiAgent')}
          </NavLink>
        )}

        {/* Tenants – visible only to platform_admin */}
        {user?.role === 'platform_admin' && (
          <NavLink
            to="/tenants"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )
            }
          >
            <Building2 className="h-4 w-4" />
            {t('nav.tenants')}
          </NavLink>
        )}

        {(user?.role === 'platform_admin' || user?.role === 'tenant_admin') && (
          <NavLink
            to="/users"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )
            }
          >
            <Users className="h-4 w-4" />
            Users
          </NavLink>
        )}
      </nav>
    </aside>
  );
}
