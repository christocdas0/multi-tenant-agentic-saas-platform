import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';

// ── Auth Slice ────────────────────────────────────────────────────────────────
// Authentication state persisted across reloads.

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  // Hydrate from localStorage on app load so token survives page refresh
  token: localStorage.getItem('accessToken'),
  refreshToken: localStorage.getItem('refreshToken'),
  user: JSON.parse(localStorage.getItem('user') ?? 'null'),
  isLoading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(
      state,
      action: PayloadAction<{ token: string; refreshToken: string; user: User }>
    ) {
      const { token, refreshToken, user } = action.payload;
      state.token = token;
      state.refreshToken = refreshToken;
      state.user = user;
      state.error = null;

      // Persist to localStorage
      localStorage.setItem('accessToken', token);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(user));
    },

    setAccessToken(state, action: PayloadAction<string>) {
      state.token = action.payload;
      localStorage.setItem('accessToken', action.payload);
    },

    logout(state) {
      state.token = null;
      state.refreshToken = null;
      state.user = null;

      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
    },

    setAuthError(state, action: PayloadAction<string>) {
      state.error = action.payload;
      state.isLoading = false;
    },

    setLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
  },
});

export const { setCredentials, setAccessToken, logout, setAuthError, setLoading } = authSlice.actions;
export default authSlice.reducer;
