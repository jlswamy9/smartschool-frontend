import { Student } from '../types';

export const money = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
export const fullName = (student: Student) => `${student.firstName} ${student.lastName}`;
