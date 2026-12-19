import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api, setAccessToken } from './api';
import App from './App';

const student = {
  student_id: 'stu-1',
  admission_no: 'SSL-2026-0001',
  first_name: 'Ananya',
  last_name: 'Reddy',
  dob: '2018-01-24',
  gender: 'female',
  class: '2',
  section: 'A',
  parent_name: 'Kavya Reddy',
  parent_phone: '9848012345',
  address: 'Hyderabad',
  admission_year: 2026,
  status: 'approved',
};

const classOne = { class_id: 'class-1', class_name: '1' };
const classTwo = { class_id: 'class-2', class_name: '2' };
const classSix = { class_id: 'class-6', class_name: '6' };
const feeStructure = {
  structure_id: 'fee-2',
  class_id: classTwo.class_id,
  billing_cycle: 'monthly',
  components: [{ name: 'tuition', amount: 3500 }, { name: 'transport', amount: 500 }],
  effective_from: '2025-04-01',
  effective_to: null,
};

const due = {
  due_id: 'due-1',
  student_id: student.student_id,
  structure_id: 'fee-1',
  amount: 4700,
  amount_paid: 2500,
  due_date: '2026-11-30',
  cycle_label: 'Nov-2026',
};

const response = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => 'application/json' },
  json: async () => body,
  text: async () => JSON.stringify(body),
}) as unknown as Response;

const fetchMock = jest.fn();

beforeEach(() => {
  setAccessToken('');
  localStorage.clear();
  sessionStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.includes('/dashboard/fees-summary')) return Promise.resolve(response({ total_collected: 2500, total_pending: 2200 }));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo, classSix] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

async function signIn() {
  render(<App />);
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'admin@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'secret' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  await screen.findByRole('heading', { name: /good morning, olivia/i });
}

test('authenticates and loads school data from the configured API', async () => {
  await signIn();
  expect(screen.getByText('Fees collected')).toBeInTheDocument();
  expect((await screen.findAllByText('₹2,500')).length).toBeGreaterThan(0);
  const login = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/login'));
  expect(login?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(login?.[1]?.body))).toMatchObject({
    tenant_unique_id: 'TNT-1',
    email: 'admin@example.com',
  });
  const studentRequest = fetchMock.mock.calls.find(([url]) => String(url).includes('/students?page='));
  expect(new Headers(studentRequest?.[1]?.headers).get('Authorization')).toBe('Bearer test-token');
  expect(studentRequest?.[1]?.cache).toBe('no-store');
});

test('lists tenant plans using the platform API', async () => {
  setAccessToken('platform-token');
  const plans = [{ id: 1, plan_name: 'MONTHLY' }];
  fetchMock.mockResolvedValue(response(plans));

  await expect(api.listTenantPlans()).resolves.toEqual(plans);

  const plansRequest = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/tenant/plans'));
  expect(plansRequest?.[1]?.method).toBeUndefined();
  expect(new Headers(plansRequest?.[1]?.headers).get('Authorization')).toBe('Bearer platform-token');
});

test('sends student search filters to the backend', async () => {
  await signIn();
  fireEvent.click(within(screen.getByRole('navigation', { name: /main navigation/i })).getByRole('button', { name: /students/i }));
  fireEvent.change(screen.getByRole('textbox', { name: /search students/i }), { target: { value: 'Ananya' } });
  expect(await screen.findByText('Ananya Reddy')).toBeInTheDocument();
  await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('q=Ananya'))).toBe(true));
});

test('populates the students list from a paginated content response', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.includes('/students')) return Promise.resolve(response({ content: [student], totalElements: 1 }));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo, classSix] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(within(screen.getByRole('navigation', { name: /main navigation/i })).getByRole('button', { name: /students/i }));
  expect(await screen.findByText('Ananya Reddy')).toBeInTheDocument();
  expect(screen.getByText('SSL-2026-0001')).toBeInTheDocument();
});

test('displays the admission status field returned by the students API', async () => {
  const studentWithAdmissionStatus = { ...student, status: undefined, admission_status: 'verified' };
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [studentWithAdmissionStatus] }));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo, classSix] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(within(screen.getByRole('navigation', { name: /main navigation/i })).getByRole('button', { name: /students/i }));
  expect(await screen.findByText('Verified', { selector: '.badge' })).toBeInTheDocument();
});

test('creates admissions with the API student schema', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.endsWith('/students') && init?.method === 'POST') {
      return Promise.resolve(response({ student_id: 'stu-new', admission_no: 'SSL-2026-0002' }, 201));
    }
    if (url.includes('/dashboard/fees-summary')) return Promise.resolve(response({}));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo, classSix] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /add new student/i }));
  fireEvent.change(screen.getByLabelText(/first name/i), { target: { value: 'Ravi' } });
  fireEvent.change(screen.getByLabelText(/last name/i), { target: { value: 'Kumar' } });
  fireEvent.change(screen.getByLabelText(/date of birth/i), { target: { value: '2018-04-02' } });
  fireEvent.click(screen.getByRole('button', { name: /continue/i }));
  fireEvent.change(screen.getByLabelText(/parent \/ guardian name/i), { target: { value: 'Suresh Kumar' } });
  fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: '9876543210' } });
  fireEvent.click(screen.getByRole('button', { name: /continue/i }));
  fireEvent.click(screen.getByRole('button', { name: /continue/i }));
  fireEvent.click(screen.getByRole('button', { name: /submit admission/i }));
  expect(await screen.findByText(/admission created: SSL-2026-0002/i)).toBeInTheDocument();
  const createCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/students') && init?.method === 'POST');
  expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
    first_name: 'Ravi',
    last_name: 'Kumar',
    dob: '2018-04-02',
    gender: 'female',
    class: '1',
    parent_name: 'Suresh Kumar',
  });
});

test('creates, edits, and deletes class masters through the school API', async () => {
  let classes = [classOne];
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.endsWith('/classes') && init?.method === 'POST') {
      classes = [...classes, { class_id: 'class-3', class_name: 'Grade 3' }];
      return Promise.resolve(response(classes[1], 201));
    }
    if (url.endsWith('/classes/class-3') && !init?.method) return Promise.resolve(response(classes[1]));
    if (url.endsWith('/classes/class-3') && init?.method === 'PUT') {
      classes = [{ ...classes[0] }, { class_id: 'class-3', class_name: 'Grade Three' }];
      return Promise.resolve(response(classes[1]));
    }
    if (url.endsWith('/classes/class-3') && init?.method === 'DELETE') {
      classes = [classes[0]];
      return Promise.resolve(response(undefined, 204));
    }
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes }));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });

  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /class masters/i }));
  fireEvent.change(screen.getByLabelText(/class name/i), { target: { value: 'Grade 3' } });
  fireEvent.click(screen.getByRole('button', { name: /create class/i }));
  expect(await screen.findByText('Grade 3')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Edit Grade 3' }));
  await waitFor(() => expect(screen.getByLabelText(/class name/i)).toHaveValue('Grade 3'));
  fireEvent.change(screen.getByLabelText(/class name/i), { target: { value: 'Grade Three' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
  expect(await screen.findByText('Grade Three')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Delete Grade Three' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete class' }));
  await waitFor(() => expect(screen.queryByText('Grade Three')).not.toBeInTheDocument());
  expect(calls.some(({ url, init }) => url.endsWith('/classes') && init?.method === 'POST')).toBe(true);
  expect(calls.some(({ url, init }) => url.endsWith('/classes/class-3') && !init?.method)).toBe(true);
  const updateCall = calls.find(({ url, init }) => url.endsWith('/classes/class-3') && init?.method === 'PUT');
  expect(JSON.parse(String(updateCall?.init?.body))).toEqual({ class_name: 'Grade Three' });
  expect(calls.some(({ url, init }) => url.endsWith('/classes/class-3') && init?.method === 'DELETE')).toBe(true);
});

test('creates a fee structure using the backend field names', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.endsWith('/fees/structures') && init?.method === 'POST') return Promise.resolve(response({ structure_id: 'fee-new' }, 201));
    if (url.includes('/dashboard/fees-summary')) return Promise.resolve(response({}));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo, classSix] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /fee structures/i }));
  fireEvent.click(screen.getByRole('button', { name: /add fee structure/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Class master'), { target: { value: classSix.class_id } });
  fireEvent.click(within(dialog).getByRole('button', { name: /save structure/i }));
  await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith('/fees/structures') && init?.method === 'POST')).toBe(true));
  expect(await screen.findByRole('heading', { name: 'Class 6 fees' })).toBeInTheDocument();
  const createCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/fees/structures') && init?.method === 'POST');
  expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
    class_id: classSix.class_id,
    billing_cycle: 'monthly',
    components: [{ name: 'tuition', amount: 3500 }],
    effective_from: expect.any(String),
    effective_to: null,
  });
});

test('shows fees mapped to the selected class in the student form', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [feeStructure] }));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /add new student/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Class'), { target: { value: classTwo.class_name } });
  expect(within(dialog).getByText('Monthly fee')).toBeInTheDocument();
  expect(within(dialog).getByText('₹4,000')).toBeInTheDocument();
  expect(within(dialog).getByText(/fee dues use the active fee structure mapped/i)).toBeInTheDocument();
});

test('generates dues using the active fee selected by the student class', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.endsWith('/classes')) return Promise.resolve(response({ classes: [classOne, classTwo] }));
    if (url.endsWith('/fees/due/generate') && init?.method === 'POST') return Promise.resolve(response({ due_id: 'due-new', amount: 4000 }, 201));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [feeStructure] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /fee dues/i }));
  fireEvent.click(screen.getByRole('button', { name: /generate dues/i }));
  expect(await screen.findByText(/1 due generated for/i)).toBeInTheDocument();

  const generateCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/fees/due/generate') && init?.method === 'POST');
  const payload = JSON.parse(String(generateCall?.[1]?.body));
  expect(payload).toMatchObject({
    student_id: student.student_id,
    billing_cycle: 'monthly',
    due_date: expect.any(String),
    cycle_label: expect.any(String),
  });
  expect(payload).not.toHaveProperty('structure_id');
});

test('records payments through the API and shows the returned receipt', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({
      token: 'test-token',
      tenant_name: 'Northwood School',
      tenant_address: '123 Campus Way, Springfield, IL',
    }));
    if (url.endsWith('/fees/payments')) return Promise.resolve(response({
      payment_id: 'payment-1',
      due_id: due.due_id,
      student_id: student.student_id,
      amount_paid: 1000,
      payment_date: '2026-11-14',
      mode: 'cash',
      receipt_no: 'R-2026-000001',
    }, 201));
    if (url.includes('/dashboard/fees-summary')) return Promise.resolve(response({}));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [{
      structure_id: 'fee-1',
      class_id: classTwo.class_id,
      billing_cycle: 'monthly',
      components: [{ name: 'Tuition', amount: 3500 }, { name: 'Transport', amount: 500 }],
      effective_from: '2025-04-01',
    }] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /fee dues/i }));
  await screen.findAllByRole('button', { name: /record payment/i });
  fireEvent.click(screen.getAllByRole('button', { name: /record payment/i })[1]);
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/amount received/i), { target: { value: '1000' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /record & generate receipt/i }));
  expect(await screen.findByText('R-2026-000001')).toBeInTheDocument();
  expect((await screen.findAllByText('Northwood School')).length).toBeGreaterThanOrEqual(2);
  const receiptDialog = screen.getByRole('dialog', { name: 'R-2026-000001' });
  expect(within(receiptDialog).getByText('123 Campus Way, Springfield, IL')).toBeInTheDocument();
  expect(within(receiptDialog).getByRole('table')).toBeInTheDocument();
  expect(within(receiptDialog).getByText('Tuition')).toBeInTheDocument();
  expect(within(receiptDialog).getByText('Transport')).toBeInTheDocument();
  expect(within(receiptDialog).getByText('₹3,500')).toBeInTheDocument();
  expect(within(receiptDialog).getByText('₹500')).toBeInTheDocument();
  expect(within(receiptDialog).getByText('₹4,000')).toBeInTheDocument();
  expect(within(receiptDialog).getByText('₹1,000')).toBeInTheDocument();
  const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);
  fireEvent.click(within(receiptDialog).getByRole('button', { name: /download pdf/i }));
  fireEvent.click(within(receiptDialog).getByRole('button', { name: /^print$/i }));
  expect(printSpy).toHaveBeenCalledTimes(2);
  printSpy.mockRestore();
  expect(localStorage.getItem('smartschool-lite-tenant-name')).toBe('Northwood School');
  expect(localStorage.getItem('smartschool-lite-tenant-address')).toBe('123 Campus Way, Springfield, IL');
  expect(screen.queryByText('TNT-1')).not.toBeInTheDocument();
  const tenantProfileCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/tenant/TNT-1'));
  expect(tenantProfileCall).toBeUndefined();
  const paymentCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/fees/payments'));
  expect(paymentCall?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(paymentCall?.[1]?.body))).toMatchObject({
    due_id: 'due-1',
    student_id: 'stu-1',
    amount_paid: 1000,
  });
});

test('shows login failures instead of signing in with demo credentials', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL) => String(input).endsWith('/auth/login')
    ? Promise.resolve(response({ message: 'Invalid credentials' }, 401))
    : Promise.resolve(response({})));
  render(<App />);
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'admin@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrong-password' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  expect(await screen.findByRole('status')).toHaveTextContent('Invalid credentials');
  expect(screen.getByRole('status')).toHaveClass('toast-error');
  expect(screen.getByText('ERROR')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /good morning/i })).not.toBeInTheDocument();
});

test('hides tenant management from a tenant login', async () => {
  await signIn();
  expect(within(screen.getByRole('navigation', { name: /main navigation/i })).queryByRole('button', { name: /^tenants/i })).not.toBeInTheDocument();
});

test('does not stay on loading for a remembered platform admin', async () => {
  setAccessToken('platform-token');
  localStorage.setItem('smartschool-lite-role', 'PLATFORM_ADMIN');

  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Tenants' })).toBeInTheDocument();
  expect(screen.queryByText('Loading school workspace…')).not.toBeInTheDocument();
});

test('uses the platform login to create a tenant', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/platform/auth/login')) return Promise.resolve(response({ token: 'platform-token' }));
    if (url.endsWith('/tenant/plans')) {
      return Promise.resolve(response([{ id: 1, plan_name: 'STARTER' }, { id: 2, plan_name: 'SCHOOL' }]));
    }
    if (url.endsWith('/tenant') && init?.method === 'POST') {
      return Promise.resolve(response({ unique_tenant_id: 'TNT-NEW' }, 201));
    }
    return Promise.resolve(response({}));
  });
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /platform admin/i }));
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'admin@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'secret-password' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  expect(await screen.findByRole('heading', { name: 'Tenants' })).toBeInTheDocument();
  await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/tenant/all?page=0&size=10'))).toBe(true));
  expect(await screen.findByRole('option', { name: 'STARTER' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'SCHOOL' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Plan'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText(/tenant name/i), { target: { value: 'Greenwood Academy' } });
  fireEvent.change(screen.getByLabelText(/tenant email/i), { target: { value: 'school@example.com' } });
  fireEvent.change(screen.getByLabelText(/first admin email/i), { target: { value: 'admin@example.com' } });
  fireEvent.change(screen.getByLabelText(/admin password/i), { target: { value: 'secret-password' } });
  fireEvent.click(screen.getByRole('button', { name: /^create tenant$/i }));
  expect(await screen.findByRole('status')).toHaveTextContent('Tenant created successfully.');
  expect(screen.getByRole('status')).toHaveClass('toast-success');
  expect(screen.getByText('SUCCESS')).toBeInTheDocument();
  const createCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/tenant') && init?.method === 'POST');
  expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
    name: 'Greenwood Academy',
    email: 'school@example.com',
    plan: { id: 2 },
    admin_email: 'admin@example.com',
  });
});

test('loads, updates, and deletes tenants through the platform CRUD endpoints', async () => {
  setAccessToken('platform-token');
  localStorage.setItem('smartschool-lite-role', 'PLATFORM_ADMIN');
  let deleted = false;
  const tenant = {
    unique_tenant_id: 'TNT-1',
    name: 'Greenwood Academy',
    email: 'school@example.com',
    phone: '5551234',
    address_line1: '12 School Road',
    address_line2: '',
    city: 'Hyderabad',
    state: 'Telangana',
    country: 'India',
    zip_code: '500001',
    plan: { id: 2, plan_name: 'MONTHLY' },
  };
  let updateCall: [RequestInfo | URL, RequestInit | undefined] | undefined;
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/tenant/plans')) {
      return Promise.resolve(response([{ id: 1, plan_name: 'STARTER' }, { id: 2, plan_name: 'MONTHLY' }]));
    }
    if (url.includes('/tenant/all')) {
      return Promise.resolve(response({ page_number: 0, page_size: 10, tenants: deleted ? [] : [tenant] }));
    }
    if (url.endsWith('/tenant/TNT-1') && init?.method === 'PUT') {
      updateCall = [input, init];
      return Promise.resolve(response(tenant));
    }
    if (url.endsWith('/tenant/TNT-1') && init?.method === 'DELETE') {
      deleted = true;
      return Promise.resolve(response(undefined, 204));
    }
    if (url.endsWith('/tenant/TNT-1')) return Promise.resolve(response(tenant));
    return Promise.resolve(response({}));
  });

  render(<App />);
  expect(await screen.findByText('Greenwood Academy')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  await waitFor(() => expect(screen.getByLabelText(/tenant name/i)).toHaveValue('Greenwood Academy'));
  expect(screen.getByLabelText('Plan')).toHaveValue('2');
  expect(screen.getByRole('option', { name: 'MONTHLY' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/tenant name/i), { target: { value: 'Updated Academy' } });
  fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
  await waitFor(() => expect(updateCall).toBeDefined());
  expect(String(updateCall?.[0])).toContain('/tenant/TNT-1');
  expect(updateCall?.[1]?.method).toBe('PUT');
  expect(JSON.parse(String(updateCall?.[1]?.body))).toMatchObject({
    name: 'Updated Academy',
    email: 'school@example.com',
    plan_id: 2,
    address_line1: '12 School Road',
  });

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByRole('heading', { name: /delete tenant/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Delete tenant' }));
  await waitFor(() => expect(deleted).toBe(true));
  expect(await screen.findByText('No tenant workspaces found.')).toBeInTheDocument();
});
