import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { setAccessToken } from './api';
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
  const studentRequest = fetchMock.mock.calls.find(([url]) => String(url).includes('/students?page='));
  expect(new Headers(studentRequest?.[1]?.headers).get('Authorization')).toBe('Bearer test-token');
});

test('sends student search filters to the backend', async () => {
  await signIn();
  fireEvent.click(within(screen.getByRole('navigation', { name: /main navigation/i })).getByRole('button', { name: /students/i }));
  fireEvent.change(screen.getByRole('textbox', { name: /search students/i }), { target: { value: 'Ananya' } });
  expect(await screen.findByText('Ananya Reddy')).toBeInTheDocument();
  await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('q=Ananya'))).toBe(true));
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

test('creates a fee structure using the backend field names', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
    if (url.endsWith('/fees/structures') && init?.method === 'POST') return Promise.resolve(response({ structure_id: 'fee-new' }, 201));
    if (url.includes('/dashboard/fees-summary')) return Promise.resolve(response({}));
    if (url.includes('/fees/dues/due-1/payments')) return Promise.resolve(response({ payments: [] }));
    if (url.includes('/fees/dues')) return Promise.resolve(response({ dues: [due] }));
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
    if (url.includes('/students')) return Promise.resolve(response({ students: [student] }));
    return Promise.resolve(response({}));
  });
  await signIn();
  fireEvent.click(screen.getByRole('button', { name: /fee structures/i }));
  fireEvent.click(screen.getByRole('button', { name: /add fee structure/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Class'), { target: { value: '6' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /save structure/i }));
  await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith('/fees/structures') && init?.method === 'POST')).toBe(true));
  expect(await screen.findByRole('heading', { name: 'Class 6 fees' })).toBeInTheDocument();
  const createCall = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/fees/structures') && init?.method === 'POST');
  expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({
    class: '6',
    billing_cycle: 'monthly',
    components: [{ name: 'tuition', amount: 3500 }],
    effective_from: expect.any(String),
    effective_to: null,
  });
});

test('records payments through the API and shows the returned receipt', async () => {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) return Promise.resolve(response({ token: 'test-token' }));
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
    if (url.includes('/fees/structures')) return Promise.resolve(response({ structures: [] }));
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
  expect(screen.queryByRole('heading', { name: /good morning/i })).not.toBeInTheDocument();
});
