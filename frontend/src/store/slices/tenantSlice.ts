import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { Tenant } from '@/types';

// ── Tenant Slice ──────────────────────────────────────────────────────────────
// Active tenant state shared across the application.

interface TenantState {
  activeTenant: Tenant | null;
  tenants: Tenant[];
  statusMessage: string | null;
}

const initialState: TenantState = {
  activeTenant: JSON.parse(localStorage.getItem('activeTenant') ?? 'null'),
  tenants: [],
  statusMessage: null,
};

const tenantSlice = createSlice({
  name: 'tenant',
  initialState,
  reducers: {
    setActiveTenant(state, action: PayloadAction<Tenant>) {
      state.activeTenant = action.payload;
      state.statusMessage = `Switched to ${action.payload.name}. Data is now scoped to this tenant.`;
      localStorage.setItem('activeTenant', JSON.stringify(action.payload));
    },
    setTenants(state, action: PayloadAction<Tenant[]>) {
      state.tenants = action.payload;
    },
    clearTenant(state) {
      state.activeTenant = null;
      state.statusMessage = 'Tenant scope cleared. You are back to platform-wide view.';
      localStorage.removeItem('activeTenant');
    },
    clearTenantStatusMessage(state) {
      state.statusMessage = null;
    },
  },
});

export const { setActiveTenant, setTenants, clearTenant, clearTenantStatusMessage } = tenantSlice.actions;
export default tenantSlice.reducer;
