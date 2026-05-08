// ── Domain types ──────────────────────────────────────────────────────────────
// Shared domain and API types.

export type Role = 'platform_admin' | 'tenant_admin' | 'buyer' | 'planner' | 'viewer';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  tenantId: string | null;
  locale: 'en' | 'ar' | 'zh';
  createdAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: 'starter' | 'professional' | 'enterprise';
  isActive: boolean;
  createdAt: string;
}

export interface TenantCreateRequest {
  name: string;
  slug: string;
  plan: 'starter' | 'professional' | 'enterprise';
}

export interface BackendTenantResponse {
  id: string;
  name: string;
  slug: string;
  plan: 'starter' | 'professional' | 'enterprise';
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  tenantId: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  price: number;
  currency: string;
  imageUrl?: string;
  tags: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ProductCreateRequest {
  sku: string;
  name: string;
  description?: string;
  category?: string;
  price: number;
  currency?: string;
  image_url?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export interface ProductEnrichmentRequest {
  sku?: string;
  name?: string;
  description?: string;
  category?: string;
  currency?: string;
  image_url?: string;
}

export interface ProductEnrichmentSuggestion {
  name: string;
  description: string;
  category: string;
  tags: string[];
  metadata: Record<string, unknown>;
  rationale: string;
}

export interface ProductEnrichmentResponse {
  run_id: string;
  suggestion: ProductEnrichmentSuggestion;
  status: 'completed' | 'failed';
}

// ── API response wrappers ─────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ── Auth shapes ───────────────────────────────────────────────────────────────
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface RefreshTokenResponse {
  access_token: string;
}

export interface UserProfileResponse {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  tenant_id: string | null;
  locale: 'en' | 'ar' | 'zh';
}

export interface ManagedUserResponse {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  tenant_id: string | null;
  locale: 'en' | 'ar' | 'zh';
  is_active: boolean;
  created_at: string;
}

export interface PaginatedBackendResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AdminUserCreateRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: Role;
  tenant_id?: string | null;
  locale?: 'en' | 'ar' | 'zh';
}

export interface UserAssignmentUpdateRequest {
  role?: Role;
  tenant_id?: string | null;
  locale?: 'en' | 'ar' | 'zh';
  is_active?: boolean;
}

// ── AI Agent shapes ───────────────────────────────────────────────────────────
export interface AgentMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolName?: string;
  timestamp: string;
}

export interface AgentRunRequest {
  prompt: string;
  context?: Record<string, unknown>;
  conversation_id?: string;
}

export interface AgentRunResponse {
  runId: string;
  conversationId: string;
  messages: AgentMessage[];
  status: 'completed' | 'running' | 'failed';
}

export interface ConversationHistoryResponse {
  conversationId: string;
  messages: AgentMessage[];
}
