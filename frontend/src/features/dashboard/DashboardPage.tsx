import { useTranslation } from 'react-i18next';
import { useGetMeQuery, useGetProductsQuery, useGetTenantsQuery } from '@/store/apiSlice';
import { useAppSelector } from '@/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Package, Building2, Bot, TrendingUp } from 'lucide-react';

// ── Dashboard ─────────────────────────────────────────────────────────────────
// Dashboard overview using cached user and tenant data.

export default function DashboardPage() {
  const { t } = useTranslation();
  const authUser = useAppSelector((s) => s.auth.user);
  const { activeTenant } = useAppSelector((s) => s.tenant);
  const { data: me, isLoading: isUserLoading } = useGetMeQuery();
  const { data: products, isLoading: isProductsLoading } = useGetProductsQuery({
    page: 1,
    pageSize: 1,
    tenantScope: activeTenant?.id ?? null,
  });
  const { data: tenants, isLoading: isTenantsLoading } = useGetTenantsQuery({ page: 1, pageSize: 100 }, {
    skip: authUser?.role !== 'platform_admin',
  });

  const activeTenantCount = authUser?.role === 'platform_admin'
    ? tenants?.items.filter((tenant) => tenant.isActive).length ?? 0
    : authUser?.tenantId
      ? 1
      : 0;

  const stats = [
    {
      label: 'Total Products',
      value: products?.total.toLocaleString() ?? '0',
      helper: activeTenant ? `Visible in ${activeTenant.name}` : 'Across your current scope',
      icon: Package,
    },
    {
      label: 'Active Tenants',
      value: activeTenantCount.toLocaleString(),
      helper:
        authUser?.role === 'platform_admin'
          ? 'Currently active workspaces on the platform'
          : 'Your assigned tenant access',
      icon: Building2,
    },
    {
      label: 'AI Agent Runs (today)',
      value: 'Later',
      helper: 'Planned for a later stage',
      icon: Bot,
    },
    {
      label: 'Revenue (MTD)',
      value: 'Later',
      helper: 'Planned for a later stage',
      icon: TrendingUp,
    },
  ];

  if (isUserLoading || isProductsLoading || isTenantsLoading) {
    return <p className="text-muted-foreground">{t('common.loading')}</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back, {me?.first_name ?? 'User'} 👋</h1>
        <p className="text-muted-foreground">
          {activeTenant ? `Viewing data for ${activeTenant.name}` : 'Platform overview'}
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{stat.helper}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick info */}
      <Card>
        <CardHeader>
          <CardTitle>Your Role & Permissions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Role', value: me?.role },
              { label: 'Tenant', value: activeTenant?.name ?? 'All tenants' },
              { label: 'Locale', value: me?.locale },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-md bg-secondary px-3 py-2 text-sm">
                <span className="text-muted-foreground">{label}: </span>
                <span className="font-medium">{value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
