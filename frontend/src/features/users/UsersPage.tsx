import { useMemo, useState } from 'react';

import { useAppSelector } from '@/store';
import {
  useCreateUserMutation,
  useGetTenantsQuery,
  useGetUsersQuery,
  useUpdateUserAssignmentMutation,
} from '@/store/apiSlice';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Plus } from 'lucide-react';
import type { AdminUserCreateRequest, ManagedUserResponse, Role, Tenant, UserAssignmentUpdateRequest } from '@/types';

const PLATFORM_ADMIN_ROLES: Role[] = ['platform_admin', 'tenant_admin', 'buyer', 'planner', 'viewer'];
const TENANT_ADMIN_ROLES: Role[] = ['buyer', 'planner', 'viewer'];

const initialForm: AdminUserCreateRequest = {
  email: '',
  password: '',
  first_name: '',
  last_name: '',
  role: 'viewer',
  tenant_id: null,
  locale: 'en',
};

export default function UsersPage() {
  const currentUser = useAppSelector((state) => state.auth.user);
  const activeTenant = useAppSelector((state) => state.tenant.activeTenant);
  const [form, setForm] = useState<AdminUserCreateRequest>(initialForm);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTenantId, setSelectedTenantId] = useState<string | undefined>(activeTenant?.id);
  const [editingUser, setEditingUser] = useState<ManagedUserResponse | null>(null);
  const [editForm, setEditForm] = useState<UserAssignmentUpdateRequest>({});
  const [editError, setEditError] = useState('');

  const isPlatformAdmin = currentUser?.role === 'platform_admin';
  const availableRoles = isPlatformAdmin ? PLATFORM_ADMIN_ROLES : TENANT_ADMIN_ROLES;

  const { data: users, isLoading: isUsersLoading } = useGetUsersQuery(
    isPlatformAdmin && selectedTenantId ? { tenantId: selectedTenantId } : undefined
  );
  const { data: tenants } = useGetTenantsQuery({ page: 1, pageSize: 100 }, { skip: !isPlatformAdmin });
  const [createUser, { isLoading: isCreating }] = useCreateUserMutation();
  const [updateUserAssignment, { isLoading: isUpdating }] = useUpdateUserAssignmentMutation();

  const tenantNameById = useMemo(
    () => new Map((tenants?.items ?? []).map((tenant: Tenant) => [tenant.id, tenant.name])),
    [tenants]
  );

  const isTenantRequired = form.role !== 'platform_admin';

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setForm(initialForm);
    setFormError('');
  };

  const handleFieldChange = (field: keyof AdminUserCreateRequest) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = event.target.value;
      setForm((current) => ({
        ...current,
        [field]: value,
        ...(field === 'role' && value === 'platform_admin' ? { tenant_id: null } : {}),
      }));
    };

  const handleCreateUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const tenantId = isPlatformAdmin ? form.tenant_id : currentUser?.tenantId;

    if (!form.email.trim() || !form.password.trim() || !form.first_name.trim() || !form.last_name.trim()) {
      setFormError('All fields are required.');
      return;
    }

    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }

    if (isTenantRequired && !tenantId) {
      setFormError('Tenant selection is required for non-platform users.');
      return;
    }

    try {
      await createUser({
        ...form,
        email: form.email.trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        tenant_id: isTenantRequired ? tenantId : null,
      }).unwrap();

      setForm(initialForm);
      setFormError('');
      setIsCreateOpen(false);
      setSuccessMessage('User created successfully.');
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;

      setFormError(message ?? 'Failed to create user.');
    }
  };

  const openEditUser = (user: ManagedUserResponse) => {
    setEditingUser(user);
    setEditError('');
    setSuccessMessage('');
    setEditForm({
      role: user.role,
      tenant_id: user.tenant_id,
      locale: user.locale,
      is_active: user.is_active,
    });
  };

  const handleEditUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser) return;
    setEditError('');
    setSuccessMessage('');

    const role = editForm.role ?? editingUser.role;
    const tenantId = isPlatformAdmin
      ? (role === 'platform_admin' ? null : (editForm.tenant_id ?? editingUser.tenant_id))
      : currentUser?.tenantId;

    if (role !== 'platform_admin' && !tenantId) {
      setEditError('Tenant assignment is required for non-platform users.');
      return;
    }

    try {
      await updateUserAssignment({
        id: editingUser.id,
        data: {
          role,
          tenant_id: role === 'platform_admin' ? null : tenantId,
          locale: editForm.locale,
          is_active: editForm.is_active,
        },
      }).unwrap();

      setEditingUser(null);
      setSuccessMessage('User updated successfully.');
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;
      setEditError(message ?? 'Failed to update user.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="text-sm text-muted-foreground">
          {isPlatformAdmin
            ? 'Platform admins can create users, assign tenant admins, and manage tenant placement.'
            : 'Tenant admins can add and manage buyer, planner, and viewer accounts inside their tenant.'}
        </p>
      </div>

      {successMessage && (
        <p className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-700">
          {successMessage}
        </p>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg">User Directory</CardTitle>
              <CardDescription>
                Admins can review user access here. Use edit to change a role, switch tenant assignment, or disable an account.
              </CardDescription>
            </div>

            <Button type="button" onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Add User
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isPlatformAdmin && (
            <div className="mb-4 max-w-xs">
              <label className="mb-1 block text-sm font-medium">Filter by Tenant</label>
              <select
                value={selectedTenantId ?? ''}
                onChange={(event) => setSelectedTenantId(event.target.value || undefined)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">All tenants</option>
                {tenants?.items.map((tenant: Tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isUsersLoading ? (
            <p className="text-sm text-muted-foreground">Loading users…</p>
          ) : users?.items.length ? (
            <div className="rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium">Name</th>
                    <th className="px-4 py-3 text-left font-medium">Email</th>
                    <th className="px-4 py-3 text-left font-medium">Role</th>
                    <th className="px-4 py-3 text-left font-medium">Tenant</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-left font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.items.map((user) => (
                    <tr key={user.id} className="border-b last:border-0">
                      <td className="px-4 py-3 font-medium">{user.first_name} {user.last_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                      <td className="px-4 py-3 capitalize">{user.role.replace('_', ' ')}</td>
                      <td className="px-4 py-3 text-muted-foreground">{user.tenant_id ? (tenantNameById.get(user.tenant_id) ?? user.tenant_id) : 'Platform'}</td>
                      <td className="px-4 py-3">{user.is_active ? 'Active' : 'Inactive'}</td>
                      <td className="px-4 py-3">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEditUser(user)}>
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No users found for this scope.</p>
          )}
        </CardContent>
      </Card>

      <Modal
        open={isCreateOpen}
        title="Add User"
        description="Create a new user and assign the correct role and tenant scope."
        onClose={closeCreateModal}
        footer={
          <>
            <Button type="submit" form="create-user-form" isLoading={isCreating}>Create User</Button>
            <Button type="button" variant="outline" onClick={closeCreateModal}>
              Cancel
            </Button>
          </>
        }
      >
        <form id="create-user-form" className="space-y-4" onSubmit={handleCreateUser}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">First Name</label>
              <input
                value={form.first_name}
                onChange={handleFieldChange('first_name')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Last Name</label>
              <input
                value={form.last_name}
                onChange={handleFieldChange('last_name')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={handleFieldChange('email')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Password</label>
              <input
                type="password"
                value={form.password}
                onChange={handleFieldChange('password')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Role</label>
              <select
                value={form.role}
                onChange={handleFieldChange('role')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {availableRoles.map((role) => (
                  <option key={role} value={role}>
                    {role.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            {isPlatformAdmin && (
              <div>
                <label className="mb-1 block text-sm font-medium">Tenant</label>
                <select
                  value={form.tenant_id ?? ''}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    tenant_id: event.target.value || null,
                  }))}
                  disabled={!isTenantRequired}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                >
                  <option value="">{isTenantRequired ? 'Select tenant' : 'Not required'}</option>
                  {tenants?.items.map((tenant: Tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {formError && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          )}
        </form>
      </Modal>

      <Modal
        open={Boolean(editingUser)}
        title="Edit User"
        description={editingUser
          ? `Update role, tenant assignment, locale, or active status for ${editingUser.first_name} ${editingUser.last_name}.`
          : undefined}
        onClose={() => setEditingUser(null)}
        footer={
          editingUser ? (
            <>
              <Button type="submit" form="edit-user-form" isLoading={isUpdating}>Save Changes</Button>
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
            </>
          ) : null
        }
      >
        {editingUser ? (
          <form id="edit-user-form" className="space-y-4" onSubmit={handleEditUser}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">Role</label>
                <select
                  value={editForm.role ?? editingUser.role}
                  onChange={(event) => setEditForm((current) => ({
                    ...current,
                    role: event.target.value as Role,
                    ...(event.target.value === 'platform_admin' ? { tenant_id: null } : {}),
                  }))}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {(isPlatformAdmin ? PLATFORM_ADMIN_ROLES : TENANT_ADMIN_ROLES).map((role) => (
                    <option key={role} value={role}>
                      {role.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>

              {isPlatformAdmin && (
                <div>
                  <label className="mb-1 block text-sm font-medium">Tenant</label>
                  <select
                    value={editForm.tenant_id ?? editingUser.tenant_id ?? ''}
                    onChange={(event) => setEditForm((current) => ({
                      ...current,
                      tenant_id: event.target.value || null,
                    }))}
                    disabled={(editForm.role ?? editingUser.role) === 'platform_admin'}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                  >
                    <option value="">{(editForm.role ?? editingUser.role) === 'platform_admin' ? 'Not required' : 'Select tenant'}</option>
                    {tenants?.items.map((tenant: Tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium">Locale</label>
                <select
                  value={editForm.locale ?? editingUser.locale}
                  onChange={(event) => setEditForm((current) => ({
                    ...current,
                    locale: event.target.value as 'en' | 'ar' | 'zh',
                  }))}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="en">en</option>
                  <option value="ar">ar</option>
                  <option value="zh">zh</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Status</label>
                <select
                  value={(editForm.is_active ?? editingUser.is_active) ? 'active' : 'inactive'}
                  onChange={(event) => setEditForm((current) => ({
                    ...current,
                    is_active: event.target.value === 'active',
                  }))}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            {editError && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {editError}
              </p>
            )}
          </form>
        ) : null}
      </Modal>
    </div>
  );
}