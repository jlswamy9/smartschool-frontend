import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  localStorage.clear();
});

test('renders the school dashboard and its key fee metrics', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /good morning, olivia/i })).toBeInTheDocument();
  expect(screen.getByText('Fees collected')).toBeInTheDocument();
  expect(screen.getByText('Pending fees')).toBeInTheDocument();
});

test('filters students by search and opens the student profile', () => {
  render(<App />);
  fireEvent.click(within(screen.getByRole('navigation', { name: /main navigation/i })).getByRole('button', { name: /students/i }));
  const search = screen.getByRole('textbox', { name: /search students/i });
  fireEvent.change(search, { target: { value: 'Ananya' } });
  expect(screen.getByText('Ananya Reddy')).toBeInTheDocument();
  expect(screen.queryByText('Aarav Sharma')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /view details/i }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Ananya Reddy');
  expect(within(screen.getByRole('dialog')).getByText('Parent / guardian')).toBeInTheDocument();
});

test('records a partial fee payment and creates a receipt', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /fee dues/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /record payment/i })[0]);
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/amount received/i), { target: { value: '1000' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /record & generate receipt/i }));
  expect(screen.getByText('Payment receipt')).toBeInTheDocument();
  expect(screen.getByText('R-2026-000005')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent(/payment recorded/i);
});

test('creates a fee structure from the fee structures page', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /fee structures/i }));
  fireEvent.click(screen.getByRole('button', { name: /add fee structure/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Class'), { target: { value: '6' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /save structure/i }));
  expect(screen.getByRole('heading', { name: 'Class 6 fees' })).toBeInTheDocument();
});

test('edits an existing student profile', () => {
  render(<App />);
  fireEvent.click(within(screen.getByRole('navigation', { name: /main navigation/i })).getByRole('button', { name: /students/i }));
  fireEvent.click(screen.getAllByRole('button', { name: /view details/i })[0]);
  fireEvent.click(screen.getByRole('button', { name: /edit details/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/first name/i), { target: { value: 'Aarav Updated' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /continue/i }));
  fireEvent.click(within(dialog).getByRole('button', { name: /continue/i }));
  fireEvent.click(within(dialog).getByRole('button', { name: /continue/i }));
  fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }));
  expect(screen.getByText('Student details updated.')).toBeInTheDocument();
  expect(screen.getByText('Aarav Updated Sharma')).toBeInTheDocument();
});

test('opens the sign-in screen and returns to the dashboard', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /sign out olivia martin/i }));
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'demo-password' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  expect(screen.getByRole('heading', { name: /good morning, olivia/i })).toBeInTheDocument();
});
