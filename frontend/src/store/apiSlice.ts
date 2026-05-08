import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { RootState } from '@/store';
import { logout, setAccessToken } from './slices/authSlice';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  RefreshTokenRequest,
  RefreshTokenResponse,
  Product,
  ProductCreateRequest,
  ProductEnrichmentRequest,
  ProductEnrichmentResponse,
  Tenant,
  TenantCreateRequest,
  BackendTenantResponse,
  UserProfileResponse,
  ManagedUserResponse,
  PaginatedBackendResponse,
  AdminUserCreateRequest,
  UserAssignmentUpdateRequest,
  ApiResponse,
  PaginatedResponse,
  AgentRunRequest,
  AgentRunResponse,
  ConversationHistoryResponse,
} from '@/types';

// ── RTK Query API Slice ───────────────────────────────────────────────────────
// Central API layer for data fetching, caching, and invalidation.

function mapTenantResponse(tenant: BackendTenantResponse): Tenant {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    plan: tenant.plan,
    isActive: tenant.is_active,
    createdAt: tenant.created_at,
  };
}

function mapAgentRunResponse(response: {
  run_id: string;
  conversation_id: string;
  messages: Array<{
    role: 'user' | 'assistant' | 'tool';
    content: string;
    tool_name?: string | null;
    timestamp: string;
  }>;
  status: 'completed' | 'running' | 'failed';
}): AgentRunResponse {
  return {
    runId: response.run_id,
    conversationId: response.conversation_id,
    messages: response.messages.map((message) => ({
      role: message.role,
      content: message.content,
      toolName: message.tool_name ?? undefined,
      timestamp: message.timestamp,
    })),
    status: response.status,
  };
}

function mapConversationHistoryResponse(response: {
  conversation_id: string;
  messages: Array<{
    role: 'user' | 'assistant' | 'tool';
    content: string;
    tool_name?: string | null;
    timestamp: string;
  }>;
}): ConversationHistoryResponse {
  return {
    conversationId: response.conversation_id,
    messages: response.messages.map((message) => ({
      role: message.role,
      content: message.content,
      toolName: message.tool_name ?? undefined,
      timestamp: message.timestamp,
    })),
  };
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api/v1',
  prepareHeaders: (headers, { getState }) => {
    const state = getState() as RootState;

    const token = state.auth.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const tenantId = state.tenant.activeTenant?.id;
    if (tenantId) headers.set('X-Tenant-ID', tenantId);

    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  const requestUrl = typeof args === 'string' ? args : args.url;
  const isAuthRoute = requestUrl.startsWith('/auth/');
  const refreshToken = (api.getState() as RootState).auth.refreshToken;

  if (result.error?.status === 401 && !isAuthRoute && refreshToken) {
    const refreshResult = await rawBaseQuery(
      {
        url: '/auth/refresh',
        method: 'POST',
        body: { refresh_token: refreshToken } satisfies RefreshTokenRequest,
      },
      api,
      extraOptions
    );

    const refreshedToken = (refreshResult.data as ApiResponse<RefreshTokenResponse> | undefined)?.data?.access_token;

    if (refreshedToken) {
      api.dispatch(setAccessToken(refreshedToken));
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      api.dispatch(logout());
    }
  } else if (result.error?.status === 401 && !isAuthRoute) {
    api.dispatch(logout());
  }

  return result;
};

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Product', 'Tenant', 'User'],

  endpoints: (builder) => ({
    // ── Auth ──────────────────────────────────────────────────────
    login: builder.mutation<ApiResponse<AuthResponse>, LoginRequest>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),

    register: builder.mutation<ApiResponse<AuthResponse>, RegisterRequest>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),

    refreshToken: builder.mutation<ApiResponse<RefreshTokenResponse>, RefreshTokenRequest>({
      query: (body) => ({ url: '/auth/refresh', method: 'POST', body }),
    }),

    // ── Products ──────────────────────────────────────────────────
    getProducts: builder.query<PaginatedResponse<Product>, { page?: number; pageSize?: number; tenantScope?: string | null }>({
      query: ({ page = 1, pageSize = 20 } = {}) =>
        `/products?page=${page}&page_size=${pageSize}`,
      providesTags: ['Product'],
    }),

    createProduct: builder.mutation<ApiResponse<Product>, ProductCreateRequest>({
      query: (body) => ({ url: '/products', method: 'POST', body }),
      invalidatesTags: ['Product'],
    }),

    updateProduct: builder.mutation<ApiResponse<Product>, { id: string; data: Partial<Product> }>({
      query: ({ id, data }) => ({ url: `/products/${id}`, method: 'PUT', body: data }),
      invalidatesTags: ['Product'],
    }),

    deleteProduct: builder.mutation<ApiResponse<null>, string>({
      query: (id) => ({ url: `/products/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Product'],
    }),

    // ── Tenants (platform_admin only) ─────────────────────────────
    getTenants: builder.query<PaginatedResponse<Tenant>, { page?: number; pageSize?: number } | void>({
      query: (params) => {
        const search = new URLSearchParams();
        search.set('page', String(params?.page ?? 1));
        search.set('page_size', String(params?.pageSize ?? 20));
        return `/tenants?${search.toString()}`;
      },
      transformResponse: (response: PaginatedBackendResponse<BackendTenantResponse>) => ({
        items: response.items.map(mapTenantResponse),
        total: response.total,
        page: response.page,
        pageSize: response.page_size,
        totalPages: response.total_pages,
      }),
      providesTags: ['Tenant'],
    }),

    createTenant: builder.mutation<Tenant, TenantCreateRequest>({
      query: (body) => ({ url: '/tenants', method: 'POST', body }),
      transformResponse: (response: BackendTenantResponse) => mapTenantResponse(response),
      invalidatesTags: ['Tenant'],
    }),

    deactivateTenant: builder.mutation<Tenant, string>({
      query: (tenantId) => ({ url: `/tenants/${tenantId}/deactivate`, method: 'PATCH' }),
      transformResponse: (response: BackendTenantResponse) => mapTenantResponse(response),
      invalidatesTags: ['Tenant'],
    }),

    reactivateTenant: builder.mutation<Tenant, string>({
      query: (tenantId) => ({ url: `/tenants/${tenantId}/reactivate`, method: 'PATCH' }),
      transformResponse: (response: BackendTenantResponse) => mapTenantResponse(response),
      invalidatesTags: ['Tenant'],
    }),

    // ── Users (RBAC-managed) ────────────────────────────────────
    getUsers: builder.query<PaginatedBackendResponse<ManagedUserResponse>, { tenantId?: string; page?: number; pageSize?: number } | void>({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.tenantId) search.set('tenant_id', params.tenantId);
        search.set('page', String(params?.page ?? 1));
        search.set('page_size', String(params?.pageSize ?? 20));
        return `/users?${search.toString()}`;
      },
      providesTags: ['User'],
    }),

    createUser: builder.mutation<ManagedUserResponse, AdminUserCreateRequest>({
      query: (body) => ({ url: '/users', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),

    updateUserAssignment: builder.mutation<ManagedUserResponse, { id: string; data: UserAssignmentUpdateRequest }>({
      query: ({ id, data }) => ({ url: `/users/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: ['User'],
    }),

    // ── Users ─────────────────────────────────────────────────────
    getMe: builder.query<UserProfileResponse, void>({
      query: () => '/users/me',
      providesTags: ['User'],
    }),

    // ── AI Agent ──────────────────────────────────────────────────
    runAgent: builder.mutation<AgentRunResponse, AgentRunRequest>({
      query: (body) => ({ url: '/ai/run', method: 'POST', body }),
      transformResponse: (response: {
        run_id: string;
        conversation_id: string;
        messages: Array<{
          role: 'user' | 'assistant' | 'tool';
          content: string;
          tool_name?: string | null;
          timestamp: string;
        }>;
        status: 'completed' | 'running' | 'failed';
      }) => mapAgentRunResponse(response),
    }),

    getConversationHistory: builder.query<ConversationHistoryResponse, string>({
      query: (conversationId) => `/ai/conversations/${conversationId}`,
      transformResponse: (response: {
        conversation_id: string;
        messages: Array<{
          role: 'user' | 'assistant' | 'tool';
          content: string;
          tool_name?: string | null;
          timestamp: string;
        }>;
      }) => mapConversationHistoryResponse(response),
    }),

    enrichProduct: builder.mutation<ProductEnrichmentResponse, ProductEnrichmentRequest>({
      query: (body) => ({ url: '/ai/product-enrichment', method: 'POST', body }),
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useRefreshTokenMutation,
  useGetProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetTenantsQuery,
  useCreateTenantMutation,
  useDeactivateTenantMutation,
  useReactivateTenantMutation,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserAssignmentMutation,
  useGetMeQuery,
  useRunAgentMutation,
  useLazyGetConversationHistoryQuery,
  useEnrichProductMutation,
} = apiSlice;
