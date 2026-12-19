import React from 'react';
import Icon from '../components/Icon';
import { dueBalance, dueStatus } from '../utils/fees';
import { fullName, money } from '../utils/display';
import { FeeDue, Student } from '../types';

type Props = {
  students: Student[];
  dues: FeeDue[];
  search: string;
  classFilter: string;
  dueFilter: string;
  totalPending: number;
  totalCollected: number;
  outstandingDues: FeeDue[];
  studentFor: (id: string) => Student | undefined;
  onSearchChange: (value: string) => void;
  onClassFilterChange: (value: string) => void;
  onDueFilterChange: (value: string) => void;
  onGenerateDues: () => void;
  onRecordPayment: (student?: Student, due?: FeeDue) => void;
  onOpenStudentFees: (student: Student) => void;
};

export default function FeeDuesPage({
  students,
  dues,
  search,
  classFilter,
  dueFilter,
  totalPending,
  totalCollected,
  outstandingDues,
  studentFor,
  onSearchChange,
  onClassFilterChange,
  onDueFilterChange,
  onGenerateDues,
  onRecordPayment,
  onOpenStudentFees,
}: Props) {
  const filteredDues = dues.filter((due) => {
    const student = studentFor(due.studentId);
    return student && `${fullName(student)} ${student.admissionNo}`.toLowerCase().includes(search.toLowerCase())
      && (classFilter === 'All classes' || student.className === classFilter)
      && (dueFilter === 'All dues' || dueStatus(due) === dueFilter);
  });

  return <>
    <div className="page-heading heading-with-action"><div><div className="eyebrow">FEES & BILLING</div><h1>Fee dues</h1><p>Track outstanding fees and record student payments.</p></div><div className="heading-actions"><button className="button button-secondary" onClick={onGenerateDues}><Icon name="calendar" /> Generate dues</button><button className="button button-primary" onClick={() => onRecordPayment()}><Icon name="plus" /> Record payment</button></div></div>
    <section className="due-summary">
      <div><span className="summary-icon summary-amber"><Icon name="receipt" /></span><span><small>Outstanding balance</small><strong>{money(totalPending)}</strong></span></div>
      <div><span className="summary-icon summary-green"><Icon name="check" /></span><span><small>Collected to date</small><strong>{money(totalCollected)}</strong></span></div>
      <div><span className="summary-icon summary-blue"><Icon name="users" /></span><span><small>Students with dues</small><strong>{new Set(outstandingDues.map((due) => due.studentId)).size}</strong></span></div>
    </section>
    <section className="panel table-panel">
      <div className="table-toolbar">
        <div className="search-box"><Icon name="search" /><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search student or admission no..." aria-label="Search fee dues" /></div>
        <div className="filter-group">
          <select className="select" value={classFilter} onChange={(event) => onClassFilterChange(event.target.value)} aria-label="Filter dues by class"><option>All classes</option>{Array.from(new Set(students.map((student) => student.className))).sort().map((className) => <option key={className} value={className}>Class {className}</option>)}</select>
          <select className="select" value={dueFilter} onChange={(event) => onDueFilterChange(event.target.value)} aria-label="Filter by due status"><option>All dues</option><option>Pending</option><option>Partial</option><option>Paid</option></select>
        </div>
      </div>
      <div className="table-meta"><span>All fee dues <b>{filteredDues.length}</b></span><button onClick={() => { onSearchChange(''); onClassFilterChange('All classes'); onDueFilterChange('All dues'); }}>Reset filters</button></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>STUDENT</th><th>CLASS</th><th>BILLING CYCLE</th><th>DUE DATE</th><th>AMOUNT</th><th>REMAINING</th><th>STATUS</th><th /></tr></thead><tbody>
        {filteredDues.map((due) => {
          const student = studentFor(due.studentId);
          if (!student) return null;
          const remaining = dueBalance(due);
          const status = dueStatus(due);
          return <tr key={due.id}>
            <td><button className="student-cell-button" onClick={() => onOpenStudentFees(student)}><span className={`avatar avatar-${student.id}`}>{student.photo}</span><span><strong>{fullName(student)}</strong><small>{student.admissionNo}</small></span></button></td>
            <td>Class {student.className} · {student.section}</td>
            <td>{due.cycle}</td>
            <td>{new Date(`${due.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
            <td>{money(due.amount)}</td>
            <td className={remaining ? 'amount-open' : 'amount-settled'}>{money(remaining)}</td>
            <td><span className={`badge badge-${status.toLowerCase()}`}><span className="badge-dot" />{status}</span></td>
            <td><button className="row-action" disabled={!remaining} onClick={() => onRecordPayment(student, due)}>{remaining ? 'Record payment' : 'View receipt'}</button></td>
          </tr>;
        })}
        {filteredDues.length === 0 && <tr><td className="empty-state" colSpan={8}><strong>No fee dues found</strong><span>Try changing your search or filters.</span></td></tr>}
      </tbody></table></div>
    </section>
  </>;
}
