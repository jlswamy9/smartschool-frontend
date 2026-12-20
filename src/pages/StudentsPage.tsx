import React from 'react';
import Icon from '../components/Icon';
import StudentTable from '../components/StudentTable';
import { Status, Student } from '../types';

type Props = {
  students: Student[];
  filteredStudents: Student[];
  search: string;
  classFilter: string;
  statusFilter: string;
  onSearchChange: (value: string) => void;
  onClassFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onExport: () => void;
  onAddStudent: () => void;
  onBulkOnboard: () => void;
  onOpenStudent: (student: Student) => void;
};

export default function StudentsPage({
  students,
  filteredStudents,
  search,
  classFilter,
  statusFilter,
  onSearchChange,
  onClassFilterChange,
  onStatusFilterChange,
  onExport,
  onAddStudent,
  onBulkOnboard,
  onOpenStudent,
}: Props) {
  return <>
    <div className="page-heading heading-with-action"><div><div className="eyebrow">SCHOOL DIRECTORY</div><h1>Students</h1><p>Manage your student records and admission applications.</p></div><div className="heading-actions"><button className="button button-secondary" onClick={onBulkOnboard}><Icon name="upload" /> Bulk onboarding</button><button className="button button-secondary" onClick={onExport}><Icon name="download" /> Export</button><button className="button button-primary" onClick={onAddStudent}><Icon name="plus" /> Add student</button></div></div>
    <section className="panel table-panel">
      <div className="table-toolbar">
        <div className="search-box"><Icon name="search" /><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search by name, admission no..." aria-label="Search students" /></div>
        <div className="filter-group">
          <select className="select" value={classFilter} onChange={(event) => onClassFilterChange(event.target.value)} aria-label="Filter by class"><option>All classes</option>{Array.from(new Set(students.map((student) => student.className))).sort().map((className) => <option key={className} value={className}>Class {className}</option>)}</select>
          <select className="select" value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value)} aria-label="Filter by admission status"><option>All statuses</option>{(['Pending', 'Verified', 'Approved', 'Rejected'] as Status[]).map((status) => <option key={status}>{status}</option>)}</select>
        </div>
      </div>
      <div className="table-meta"><span>All students <b>{filteredStudents.length}</b></span><button onClick={() => { onSearchChange(''); onClassFilterChange('All classes'); onStatusFilterChange('All statuses'); }}>Reset filters</button></div>
      <StudentTable students={filteredStudents} onOpen={onOpenStudent} />
      <div className="table-pagination"><span>Showing <strong>{filteredStudents.length ? 1 : 0}–{filteredStudents.length}</strong> of <strong>{filteredStudents.length}</strong> students</span><div><button disabled aria-label="Previous page">‹</button><button className="current-page">1</button><button disabled aria-label="Next page">›</button></div></div>
    </section>
  </>;
}
