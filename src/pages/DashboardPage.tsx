import React from 'react';
import Icon from '../components/Icon';
import StudentTable from '../components/StudentTable';
import { money } from '../utils/display';
import { Student } from '../types';

type Props = {
  students: Student[];
  userName: string;
  totalCollected: number;
  totalPending: number;
  onAddStudent: () => void;
  onViewStudents: (status?: string) => void;
  onOpenStudent: (student: Student) => void;
};

export default function DashboardPage({
  students,
  userName,
  totalCollected,
  totalPending,
  onAddStudent,
  onViewStudents,
  onOpenStudent,
}: Props) {
  const pendingCount = students.filter((student) => student.status === 'Pending').length;
  const verifiedCount = students.filter((student) => student.status === 'Verified').length;
  const approvedCount = students.filter((student) => student.status === 'Approved').length;
  const rejectedCount = students.filter((student) => student.status === 'Rejected').length;
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = userName.trim().split(/\s+/)[0] || 'there';

  return <>
    <div className="page-heading heading-with-action">
      <div>
        <div className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
        <h1>{greeting}, {firstName} <span className="wave">✦</span></h1>
        <p>Here’s what’s happening at your school today.</p>
      </div>
      <button className="button button-primary" onClick={onAddStudent}><Icon name="plus" /> Add new student</button>
    </div>
    <section className="stats-grid" aria-label="School overview">
      <article className="stat-card"><div className="stat-top"><span>Total students</span><span className="stat-icon blue"><Icon name="users" /></span></div><strong>{students.length.toLocaleString('en-IN')}</strong><div className="stat-foot"><span className="trend-up">↑ 8.2%</span><span> vs last month</span><span className="stat-spark spark-blue">▂▅▃▆▄▇▅</span></div></article>
      <article className="stat-card"><div className="stat-top"><span>Fees collected</span><span className="stat-icon green"><Icon name="wallet" /></span></div><strong>{money(totalCollected)}</strong><div className="stat-foot"><span className="trend-up">↑ 12.5%</span><span> vs last month</span><span className="stat-spark spark-green">▂▄▃▅▄▇▆</span></div></article>
      <article className="stat-card"><div className="stat-top"><span>Pending fees</span><span className="stat-icon amber"><Icon name="receipt" /></span></div><strong>{money(totalPending)}</strong><div className="stat-foot"><span className="trend-down">↓ 2.4%</span><span> vs last month</span><span className="stat-spark spark-amber">▇▅▆▄▅▃▄</span></div></article>
      <article className="stat-card"><div className="stat-top"><span>New admissions</span><span className="stat-icon purple"><Icon name="users" /></span></div><strong>{pendingCount + verifiedCount}</strong><div className="stat-foot"><span className="trend-up">↑ 4 new</span><span> this month</span><span className="stat-spark spark-purple">▂▃▅▄▆▄▇</span></div></article>
    </section>
    <section className="dashboard-grid">
      <article className="panel collection-panel">
        <div className="panel-heading"><div><h2>Fee collection</h2><p>Keep track of your school’s income</p></div><select className="select select-compact" aria-label="Collection period"><option>This month</option><option>Last month</option><option>This year</option></select></div>
        <div className="chart-summary"><strong>{money(totalCollected)}</strong><span className="trend-up">↑ 12.5%</span><span> vs previous period</span></div>
        <div className="chart" role="img" aria-label="Fee collection trend from May to November"><div className="chart-y-labels"><span>₹60k</span><span>₹40k</span><span>₹20k</span><span>₹0</span></div><div className="chart-body"><div className="chart-grid-lines"><i /><i /><i /><i /></div><svg viewBox="0 0 700 180" preserveAspectRatio="none" className="chart-svg"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#5572e8" stopOpacity=".2" /><stop offset="100%" stopColor="#5572e8" stopOpacity="0" /></linearGradient></defs><path d="M0 130 C45 124 48 88 100 100 S155 75 200 88 S250 115 300 92 S355 50 400 72 S455 102 500 65 S550 38 600 57 S650 24 700 31 L700 180 L0 180Z" fill="url(#area)" /><path d="M0 130 C45 124 48 88 100 100 S155 75 200 88 S250 115 300 92 S355 50 400 72 S455 102 500 65 S550 38 600 57 S650 24 700 31" fill="none" stroke="#6479e8" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg><div className="chart-months"><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span></div></div></div>
        <div className="chart-legend"><span><i className="legend-dot collected" />Collected</span><span><i className="legend-dot previous" />Previous period</span></div>
      </article>
      <article className="panel admissions-panel">
        <div className="panel-heading"><div><h2>Admission overview</h2><p>Student application status</p></div><button className="text-button" onClick={() => onViewStudents('All statuses')}>View all <Icon name="arrow" /></button></div>
        <div className="admission-total"><strong>{students.length}</strong><span>total applications</span><span className="admission-avatars">{students.slice(0, 4).map((student) => <i key={student.id} className={`avatar avatar-${student.id}`}>{student.photo}</i>)}</span></div>
        <div className="admission-bar"><i className="bar-approved" style={{ width: `${approvedCount / students.length * 100}%` }} /><i className="bar-verified" style={{ width: `${verifiedCount / students.length * 100}%` }} /><i className="bar-pending" style={{ width: `${pendingCount / students.length * 100}%` }} /><i className="bar-rejected" style={{ width: `${rejectedCount / students.length * 100}%` }} /></div>
        <div className="admission-legend"><span><i className="dot-approved" />Approved <b>{approvedCount}</b></span><span><i className="dot-pending" />Pending <b>{pendingCount + verifiedCount}</b></span><span><i className="dot-rejected" />Rejected <b>{rejectedCount}</b></span></div>
        <div className="admission-note"><span className="note-icon">↗</span><span><strong>{pendingCount} applications</strong> are waiting for your review.</span><button onClick={() => onViewStudents('Pending')}>Review</button></div>
      </article>
    </section>
    <section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent students</h2><p>Your latest student admissions</p></div><button className="text-button" onClick={() => onViewStudents()}>View all students <Icon name="arrow" /></button></div><StudentTable students={students.slice(0, 5)} onOpen={onOpenStudent} compact /></section>
  </>;
}
