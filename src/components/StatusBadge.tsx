import React from 'react';
import { Status } from '../types';

export default function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}><span className="badge-dot" />{status}</span>;
}
