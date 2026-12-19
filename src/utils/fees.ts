import { FeeDue } from '../types';

export type DueStatus = 'Paid' | 'Partial' | 'Pending';

export const dueBalance = (due: FeeDue) => Math.max(0, due.amount - due.paid);
export const dueStatus = (due: FeeDue): DueStatus =>
  due.paid >= due.amount ? 'Paid' : due.paid > 0 ? 'Partial' : 'Pending';
