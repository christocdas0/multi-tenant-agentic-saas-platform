import { configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import authReducer from './slices/authSlice';
import tenantReducer from './slices/tenantSlice';
import { apiSlice } from './apiSlice';

// ── Redux store ───────────────────────────────────────────────────────────────
// Root Redux store configuration.
export const store = configureStore({
  reducer: {
    auth: authReducer,
    tenant: tenantReducer,
    [apiSlice.reducerPath]: apiSlice.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(apiSlice.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Pre-typed hooks to avoid repetitive typing in every component
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
