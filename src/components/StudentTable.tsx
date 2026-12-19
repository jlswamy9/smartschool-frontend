import React from 'react';
import { fullName } from '../utils/display';
import { Student } from '../types';
import StatusBadge from './StatusBadge';

type Props = {
  students: Student[];
  onOpen: (student: Student) => void;
  compact?: boolean;
};

export default function StudentTable({ students, onOpen, compact = false }: Props) {
  return <div className="table-scroll"><table className={`data-table ${compact ? 'compact-table' : ''}`}><thead><tr><th>STUDENT</th><th>CLASS</th><th>PARENT / GUARDIAN</th><th>ADMISSION DATE</th><th>STATUS</th><th /></tr></thead><tbody>{students.map((student) => <tr key={student.id}><td><button className="student-cell-button" onClick={() => onOpen(student)}><span className={`avatar avatar-${student.id}`}>{student.photo}</span><span><strong>{fullName(student)}</strong><small>{student.admissionNo}</small></span></button></td><td>Class {student.className} <span className="muted">·</span> {student.section}</td><td><span className="parent-cell"><strong>{student.parentName}</strong><small>{student.parentPhone}</small></span></td><td>{new Date(`${student.admissionYear}-04-01T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td><StatusBadge status={student.status} /></td><td><button className="row-action" onClick={() => onOpen(student)}>View details</button></td></tr>)}</tbody>{students.length === 0 && <tbody><tr><td className="empty-state" colSpan={6}><strong>No students found</strong><span>Try changing your search or filters.</span></td></tr></tbody>}</table></div>;
}
