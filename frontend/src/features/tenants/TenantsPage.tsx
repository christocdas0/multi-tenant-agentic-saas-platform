import { useEffect, useMemo, useState } from 'react';

import {
  apiSlice,
  useGetTenantsQuery,
  useCreateTenantMutation,
  useDeactivateTenantMutation,
  useReactivateTenantMutation,
} from '@/store/apiSlice';
import { useAppDispatch } from '@/store';
import { clearTenant, setActiveTenant } from '@/store/slices/tenantSlice';
import { useAppSelector } from '@/store';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/utils/cn';
import { Building2, CheckCircle, RotateCcw, XCircle } from 'lucide-react';
import type { Tenant } from '@/types';

// ── Tenants Page (platform_admin only) ───────────────────────────────────────
// Multi-tenant administration view.

export default function TenantsPage() {
  const pageSize = 5;
  const dispatch = useAppDispatch();
  const activeTenant = useAppSelector((state) => state.tenant.activeTenant);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [tenantName, setTenantName] = useState('');
  const [tenantPlan, setTenantPlan] = useState<Tenant['plan']>('starter');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [tenantToDeactivate, setTenantToDeactivate] = useState<Tenant | null>(null);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetTenantsQuery({ page: 1, pageSize: 100 });
  const [createTenant, { isLoading: isCreating }] = useCreateTenantMutation();
  const [deactivateTenant, { isLoading: isDeactivating }] = useDeactivateTenantMutation();
  const [reactivateTenant, { isLoading: isReactivating }] = useReactivateTenantMutation();

  const orderedTenants = useMemo(() => {
    const tenants = [...(data?.items ?? [])];

    if (!activeTenant) {
      return tenants;
    }

    return tenants.sort((left, right) => {
      if (left.id === activeTenant.id) return -1;
      if (right.id === activeTenant.id) return 1;
      return left.name.localeCompare(right.name);
    });
  }, [activeTenant, data?.items]);

  const totalPages = Math.max(1, Math.ceil(orderedTenants.length / pageSize));
  const paginatedTenants = orderedTenants.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [activeTenant?.id]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const generateSlug = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setTenantName('');
    setTenantPlan('starter');
    setFormError('');
  };

  const handleCreateTenant = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const name = tenantName.trim();
    const slug = generateSlug(name);

    if (!name) {
      setFormError('Tenant name is required.');
      return;
    }

    if (!slug) {
      setFormError('Tenant name must contain letters or numbers.');
      return;
    }

    try {
      await createTenant({
        name,
        slug,
        plan: tenantPlan,
      }).unwrap();

      setTenantName('');
      setTenantPlan('starter');
      setIsCreateOpen(false);
      setSuccessMessage(`Tenant "${name}" created successfully.`);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;
      setFormError(message ?? 'Failed to create tenant.');
    }
  };

  const handleDeactivateTenant = async () => {
    if (!tenantToDeactivate) return;

    setFormError('');
    setSuccessMessage('');

    try {
      await deactivateTenant(tenantToDeactivate.id).unwrap();

      if (activeTenant?.id === tenantToDeactivate.id) {
        dispatch(clearTenant());
        dispatch(apiSlice.util.resetApiState());
      }

      setSuccessMessage(`Tenant "${tenantToDeactivate.name}" deactivated successfully.`);
      setTenantToDeactivate(null);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;
      setFormError(message ?? 'Failed to deactivate tenant.');
    }
  };

  const handleReactivateTenant = async (tenant: Tenant) => {
    setFormError('');
    setSuccessMessage('');

    try {
      await reactivateTenant(tenant.id).unwrap();
      setSuccessMessage(`Tenant "${tenant.name}" reactivated successfully.`);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;

      if (message === 'Not Found') {
        setFormError('Tenant reactivation route is not available in the running backend yet. Restart the backend server and try again.');
        return;
      }

      setFormError(message ?? 'Failed to reactivate tenant.');
    }
  };

  const handleSwitchTenant = (tenant: Tenant) => {
    dispatch(setActiveTenant(tenant));
    dispatch(apiSlice.util.resetApiState());
    setPage(1);
    setFormError('');
    setSuccessMessage(`Switched to tenant "${tenant.name}". Product and dashboard data refreshed for this scope.`);
  };

  if (isLoading) return <p className="text-muted-foreground">Loading tenants…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tenants</h1>
          <p className="text-sm text-muted-foreground">
            Manage organisations on the platform. Only platform admins see this page.
          </p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}>
          <Building2 className="h-4 w-4" />
          Create Tenant
        </Button>
      </div>

      {successMessage && (
        <p className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-700">
          {successMessage}
        </p>
      )}

      {formError && !isCreateOpen && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="overflow-hidden rounded-lg border">
        <div className="max-h-[250px] overflow-auto">
          <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-background">
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left font-medium">Name</th>
              <th className="px-4 py-3 text-left font-medium">Slug</th>
              <th className="px-4 py-3 text-left font-medium">Plan</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedTenants.map((tenant: Tenant) => {
              const isCurrentTenant = activeTenant?.id === tenant.id;

              return (
              <tr
                key={tenant.id}
                className={cn(
                  'border-b last:border-0',
                  isCurrentTenant ? 'bg-primary/5' : undefined
                )}
              >
                <td className="px-4 py-3 font-medium">{tenant.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{tenant.slug}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-secondary px-2 py-0.5 capitalize">
                    {tenant.plan}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {tenant.isActive ? (
                    <span className="flex items-center gap-1 text-green-600">
                      <CheckCircle className="h-3.5 w-3.5" /> Active
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-destructive">
                      <XCircle className="h-3.5 w-3.5" /> Inactive
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    {isCurrentTenant ? (
                      <span className="inline-flex h-9 items-center rounded-md border border-primary/20 bg-primary/10 px-3 text-sm font-medium text-primary">
                        Current Scope
                      </span>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSwitchTenant(tenant)}
                        disabled={!tenant.isActive}
                      >
                        Switch to
                      </Button>
                    )}
                    {tenant.isActive ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        isLoading={isDeactivating}
                        onClick={() => setTenantToDeactivate(tenant)}
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={isReactivating}
                        onClick={() => handleReactivateTenant(tenant)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reactivate
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );})}
          </tbody>
          </table>
        </div>

        <div className="flex items-center justify-center gap-2 border-t bg-background px-4 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      <Modal
        open={isCreateOpen}
        title="Create Tenant"
        description="Create a tenant workspace. The slug is generated automatically from the tenant name."
        onClose={closeCreateModal}
        footer={
          <>
            <Button type="submit" form="create-tenant-form" isLoading={isCreating}>Create Tenant</Button>
            <Button type="button" variant="outline" onClick={closeCreateModal}>
              Cancel
            </Button>
          </>
        }
      >
        <form id="create-tenant-form" onSubmit={handleCreateTenant}>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">Tenant Name</label>
                <input
                  value={tenantName}
                  onChange={(event) => setTenantName(event.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Acme Retail"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Plan</label>
                <select
                  value={tenantPlan}
                  onChange={(event) => setTenantPlan(event.target.value as Tenant['plan'])}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="starter">starter</option>
                  <option value="professional">professional</option>
                  <option value="enterprise">enterprise</option>
                </select>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Generated slug: <span className="font-mono">{generateSlug(tenantName) || 'tenant-slug'}</span>
            </p>

            {formError && isCreateOpen ? (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            ) : null}
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(tenantToDeactivate)}
        title="Deactivate Tenant"
        description={tenantToDeactivate
          ? `Deactivate tenant "${tenantToDeactivate.name}"?`
          : undefined}
        onClose={() => setTenantToDeactivate(null)}
        className="max-w-md"
        footer={
          <>
            <Button type="button" variant="destructive" isLoading={isDeactivating} onClick={handleDeactivateTenant}>
              Deactivate
            </Button>
            <Button type="button" variant="outline" onClick={() => setTenantToDeactivate(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          The tenant will keep its data, but switching and assignment will stay blocked until it is reactivated.
        </p>
      </Modal>

      {/* Multi-tenancy explanation card */}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="text-sm">Platform Note: Multi-Tenancy Architecture</CardTitle>
          <CardDescription>
            A tenant represents one organisation or workspace on the platform. Use <strong>Switch to</strong>
            to set the current tenant scope for platform-admin browsing. You can clear the selected
            tenant from the top bar to return to platform-wide scope. <strong>Status</strong> shows whether
            the tenant is active and available for assignment and scoped requests, while the highlighted row
            marks the tenant currently selected in your scope. <strong>Deactivate</strong>
            is the safe replacement for delete in the current phase so tenant records are preserved, and
            <strong> Reactivate</strong> restores a previously disabled tenant.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
