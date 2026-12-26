const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const API_ROOT = `${API_BASE_URL}/v1/api`;
const TOKEN_KEY = 'smartschool-lite-token';

let accessToken = '';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export function setAccessToken(token: string, remember = true) {
  accessToken = token;
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (token) {
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  }
}

export function getAccessToken() {
  if (!accessToken) accessToken = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
  return accessToken;
}

async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (authenticated) {
    const token = getAccessToken();
    if (!token) throw new ApiError('Your session has expired. Please sign in again.', 401);
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? window.setTimeout(() => controller.abort(), 15000) : null;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      headers,
      cache: options.cache || 'no-store',
      signal: controller?.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The SmartSchool API did not respond in time.', 0);
    }
    throw new ApiError(error instanceof Error ? error.message : 'Unable to reach the SmartSchool API.', 0);
  } finally {
    if (timeout !== null) window.clearTimeout(timeout);
  }

  if (!response.ok) {
    const responseText = await response.text();
    let message = responseText;
    try {
      const body = JSON.parse(responseText) as { message?: unknown; error?: unknown };
      const details = body.message || body.error;
      message = typeof details === 'string' ? details : details ? JSON.stringify(details) : responseText;
    } catch {
      // Use the response text when the server does not return JSON.
    }
    throw new ApiError(message || `Request failed (${response.status}).`, response.status);
  }
  if (response.status === 204) return undefined as T;
  if (response.headers.get('content-type')?.includes('application/json')) return response.json() as Promise<T>;
  return response.blob() as Promise<T>;
}

const json = (value: unknown): RequestInit => ({ body: JSON.stringify(value) });
const idPath = (id: string) => encodeURIComponent(id);

export const api = {
  platformLogin: (email: string, password: string) =>
    request<{ token: string }>('/platform/auth/login', {
      method: 'POST',
      ...json({ email, password }),
    }, false),
  login: (tenantUniqueId: string, email: string, password: string) =>
    request<{
      token: string;
      tenant_name?: string;
      tenant_address?: string;
      tenant_address_line1?: string;
      tenant_address_line2?: string;
      tenant_city?: string;
      tenant_state?: string;
      tenant_country?: string;
      tenant_zip_code?: string;
      address_line1?: string;
      address_line2?: string;
      address?: string;
      city?: string;
      state?: string;
      country?: string;
      zip_code?: string;
    }>('/auth/login', {
      method: 'POST',
      ...json({
        tenant_unique_id: tenantUniqueId,
        email,
        password,
      }),
    }, false),
  listTenantPlans: () => request<unknown[]>('/tenant/plans'),
  createTenant: (tenant: Record<string, unknown> & { name: string; email: string; plan: { id: number }; admin_email: string; admin_password: string }) =>
    request<unknown>('/tenant', { method: 'POST', ...json(tenant) }),
  listTenants: (query: { page?: number; size?: number } = {}) => {
    const params = new URLSearchParams({
      page: String(query.page ?? 0),
      size: String(query.size ?? 10),
    });
    return request<unknown>(`/tenant/all?${params.toString()}`);
  },
  getTenant: (tenantUniqueId: string) => request<unknown>(`/tenant/${idPath(tenantUniqueId)}`),
  updateTenant: (tenantUniqueId: string, tenant: Record<string, unknown>) =>
    request<unknown>(`/tenant/${idPath(tenantUniqueId)}`, { method: 'PUT', ...json(tenant) }),
  deleteTenant: (tenantUniqueId: string) =>
    request<void>(`/tenant/${idPath(tenantUniqueId)}`, { method: 'DELETE' }),
  createTenantAdmin: (email: string, password: string) =>
    request<unknown>('/auth/admins', { method: 'POST', ...json({ email, password }) }),
  changePassword: (currentPassword: string, newPassword: string, platformAdmin = false) =>
    request<unknown>(platformAdmin ? '/platform/auth/password' : '/auth/password', {
      method: platformAdmin ? 'POST' : 'PUT',
      ...json({ current_password: currentPassword, new_password: newPassword }),
    }),
  createStaffUser: (email: string, password: string, role: string) => request('/auth/users', { method: 'POST', ...json({ email, password, role }) }),
  bulkOnboardStudents: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<unknown[]>('/students/bulk', { method: 'POST', body: form });
  },
  getSchoolProfile: () => request<unknown>('/school/profile'),
  updateSchoolProfile: (profile: Record<string, unknown>) =>
    request<unknown>('/school/profile', { method: 'PUT', ...json(profile) }),
  uploadSchoolAsset: (asset: 'logo' | 'signature', file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<unknown>(`/school/profile/${asset}`, { method: 'POST', body: form });
  },
  getSchoolAssetContent: (asset: 'logo' | 'signature') =>
    request<Blob | undefined>(`/school/profile/${asset}/content`),
  listStudents: (query: { q?: string; className?: string; status?: string; page?: number; size?: number } = {}) => {
    const params = new URLSearchParams();
    if (query.q) params.set('q', query.q);
    if (query.className) params.set('class', query.className);
    if (query.status) params.set('status', query.status.toLowerCase());
    if (query.page) params.set('page', String(query.page));
    if (query.size) params.set('size', String(query.size));
    const search = params.toString();
    return request<unknown>(`/students${search ? `?${search}` : ''}`);
  },
  getStudent: (id: string) => request<unknown>(`/students/${idPath(id)}`),
  createStudent: (student: Record<string, unknown>) => request<unknown>('/students', { method: 'POST', ...json(student) }),
  updateStudent: (id: string, student: Record<string, unknown>) => request<unknown>(`/students/${idPath(id)}`, { method: 'PUT', ...json(student) }),
  updateStudentStatus: (id: string, status: string) => request<unknown>(`/students/${idPath(id)}/status`, { method: 'PATCH', ...json({ status: status.toLowerCase() }) }),
  listStudentDocuments: (id: string) => request<unknown>(`/students/${idPath(id)}/documents`),
  uploadStudentDocument: (id: string, docType: string, file: File) => {
    const form = new FormData();
    form.append('docType', docType);
    form.append('file', file);
    return request<unknown>(`/students/${idPath(id)}/documents`, { method: 'POST', body: form });
  },
  downloadStudentDocument: (studentId: string, documentId: string) => request<Blob>(`/students/${idPath(studentId)}/documents/${idPath(documentId)}/content`),
  listClasses: () => request<unknown>('/classes'),
  getClass: (id: string) => request<unknown>(`/classes/${idPath(id)}`),
  createClass: (className: string) => request<unknown>('/classes', { method: 'POST', ...json({ class_name: className }) }),
  updateClass: (id: string, className: string) => request<unknown>(`/classes/${idPath(id)}`, { method: 'PUT', ...json({ class_name: className }) }),
  deleteClass: (id: string) => request<void>(`/classes/${idPath(id)}`, { method: 'DELETE' }),
  listFeeStructures: (query: string | { className?: string; studentId?: string } = {}) => {
    const params = new URLSearchParams();
    const filters: { className?: string; studentId?: string } = typeof query === 'string' ? { className: query } : query;
    if (filters.className) params.set('class', filters.className);
    if (filters.studentId) params.set('student_id', filters.studentId);
    const search = params.toString();
    return request<unknown>(`/fees/structures${search ? `?${search}` : ''}`);
  },
  createFeeStructure: (structure: Record<string, unknown>) => request<unknown>('/fees/structures', { method: 'POST', ...json(structure) }),
  updateFeeStructure: (id: string, structure: Record<string, unknown>) => request<unknown>(`/fees/structures/${idPath(id)}`, { method: 'PUT', ...json(structure) }),
  generateFeeDue: (due: Record<string, unknown>) => request<unknown>('/fees/due/generate', { method: 'POST', ...json(due) }),
  listFeeDues: (query: { studentId?: string; className?: string; status?: string } = {}) => {
    const params = new URLSearchParams();
    if (query.studentId) params.set('student_id', query.studentId);
    if (query.className) params.set('class', query.className);
    if (query.status) params.set('status', query.status.toLowerCase());
    const search = params.toString();
    return request<unknown>(`/fees/dues${search ? `?${search}` : ''}`);
  },
  createPayment: (payment: Record<string, unknown>) => request<unknown>('/fees/payments', { method: 'POST', ...json(payment) }),
  listDuePayments: (dueId: string) => request<unknown>(`/fees/dues/${idPath(dueId)}/payments`),
  getPayment: (id: string) => request<unknown>(`/fees/payments/${idPath(id)}`),
  updatePayment: (id: string, payment: Record<string, unknown>) => request<unknown>(`/fees/payments/${idPath(id)}`, { method: 'PUT', ...json(payment) }),
  deletePayment: (id: string) => request<void>(`/fees/payments/${idPath(id)}`, { method: 'DELETE' }),
  downloadPaymentReceipt: (id: string) => request<Blob>(`/fees/payments/${idPath(id)}/receipt`),
  getFeeSummary: (from: string, to: string) => {
    const params = new URLSearchParams({ from, to });
    return request<unknown>(`/dashboard/fees-summary?${params.toString()}`);
  },
  listAnnouncements: (query: { page?: number; size?: number } = {}) => {
    const params = new URLSearchParams({
      page: String(query.page ?? 1),
      size: String(query.size ?? 20),
    });
    return request<unknown>(`/announcements?${params.toString()}`);
  },
  createAnnouncement: (announcement: Record<string, unknown>) =>
    request<unknown>('/announcements', { method: 'POST', ...json(announcement) }),
  getAnnouncement: (id: string) => request<unknown>(`/announcements/${idPath(id)}`),
};
