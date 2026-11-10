import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import './App.css';

type Status = 'Approved' | 'Pending' | 'Verified' | 'Rejected';
type Student = {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  className: string;
  section: string;
  parentName: string;
  parentPhone: string;
  address: string;
  admissionYear: number;
  status: Status;
  photo: string;
  documents: string[];
};
type FeeStructure = {
  id: string;
  className: string;
  cycle: 'Monthly' | 'Quarterly' | 'Annual';
  components: { name: string; amount: number }[];
  effectiveFrom: string;
};
type FeeDue = {
  id: string;
  studentId: string;
  structureId: string;
  amount: number;
  paid: number;
  dueDate: string;
  cycle: string;
};
type Payment = {
  id: string;
  dueId: string;
  studentId: string;
  amount: number;
  date: string;
  mode: string;
  reference: string;
  receiptNo: string;
  remarks: string;
};
type SchoolData = {
  students: Student[];
  structures: FeeStructure[];
  dues: FeeDue[];
  payments: Payment[];
};
type Page = 'Dashboard' | 'Students' | 'Fee structures' | 'Fee dues';

const initialData: SchoolData = {
  students: [
    { id: 's1', admissionNo: 'SSL-2025-0001', firstName: 'Aarav', lastName: 'Sharma', dob: '2017-08-12', gender: 'Male', className: '3', section: 'A', parentName: 'Rohan Sharma', parentPhone: '98765 43210', address: 'Banjara Hills, Hyderabad', admissionYear: 2025, status: 'Approved', photo: 'AS', documents: ['Birth certificate', 'Aadhaar card'] },
    { id: 's2', admissionNo: 'SSL-2025-0002', firstName: 'Ananya', lastName: 'Reddy', dob: '2018-01-24', gender: 'Female', className: '2', section: 'A', parentName: 'Kavya Reddy', parentPhone: '98480 12345', address: 'Jubilee Hills, Hyderabad', admissionYear: 2025, status: 'Approved', photo: 'AR', documents: ['Birth certificate', 'Photo'] },
    { id: 's3', admissionNo: 'SSL-2025-0003', firstName: 'Vihaan', lastName: 'Patel', dob: '2016-11-03', gender: 'Male', className: '4', section: 'B', parentName: 'Mihir Patel', parentPhone: '99887 65432', address: 'Madhapur, Hyderabad', admissionYear: 2025, status: 'Pending', photo: 'VP', documents: ['Birth certificate'] },
    { id: 's4', admissionNo: 'SSL-2025-0004', firstName: 'Diya', lastName: 'Kumar', dob: '2018-05-16', gender: 'Female', className: '2', section: 'B', parentName: 'Neha Kumar', parentPhone: '97001 23456', address: 'Kondapur, Hyderabad', admissionYear: 2025, status: 'Verified', photo: 'DK', documents: ['Birth certificate', 'Transfer certificate'] },
    { id: 's5', admissionNo: 'SSL-2025-0005', firstName: 'Reyansh', lastName: 'Gupta', dob: '2015-03-08', gender: 'Male', className: '5', section: 'A', parentName: 'Priya Gupta', parentPhone: '98490 76543', address: 'Gachibowli, Hyderabad', admissionYear: 2025, status: 'Approved', photo: 'RG', documents: ['Birth certificate', 'Aadhaar card'] },
    { id: 's6', admissionNo: 'SSL-2025-0006', firstName: 'Saanvi', lastName: 'Rao', dob: '2017-06-29', gender: 'Female', className: '3', section: 'A', parentName: 'Arjun Rao', parentPhone: '90102 33445', address: 'Miyapur, Hyderabad', admissionYear: 2025, status: 'Rejected', photo: 'SR', documents: ['Birth certificate'] },
  ],
  structures: [
    { id: 'f1', className: '2', cycle: 'Monthly', components: [{ name: 'Tuition fee', amount: 3500 }, { name: 'Transport', amount: 800 }, { name: 'Activities', amount: 400 }], effectiveFrom: '2025-04-01' },
    { id: 'f2', className: '3', cycle: 'Monthly', components: [{ name: 'Tuition fee', amount: 4000 }, { name: 'Transport', amount: 900 }, { name: 'Activities', amount: 500 }], effectiveFrom: '2025-04-01' },
    { id: 'f3', className: '4', cycle: 'Monthly', components: [{ name: 'Tuition fee', amount: 4500 }, { name: 'Transport', amount: 900 }], effectiveFrom: '2025-04-01' },
    { id: 'f4', className: '5', cycle: 'Monthly', components: [{ name: 'Tuition fee', amount: 5000 }, { name: 'Transport', amount: 1000 }], effectiveFrom: '2025-04-01' },
  ],
  dues: [
    { id: 'd1', studentId: 's1', structureId: 'f2', amount: 5400, paid: 5400, dueDate: '2025-11-10', cycle: 'Nov 2025' },
    { id: 'd2', studentId: 's2', structureId: 'f1', amount: 4700, paid: 2500, dueDate: '2025-11-10', cycle: 'Nov 2025' },
    { id: 'd3', studentId: 's3', structureId: 'f3', amount: 5400, paid: 0, dueDate: '2025-11-10', cycle: 'Nov 2025' },
    { id: 'd4', studentId: 's4', structureId: 'f1', amount: 4700, paid: 4700, dueDate: '2025-11-10', cycle: 'Nov 2025' },
    { id: 'd5', studentId: 's5', structureId: 'f4', amount: 6000, paid: 0, dueDate: '2025-11-10', cycle: 'Nov 2025' },
    { id: 'd6', studentId: 's6', structureId: 'f2', amount: 5400, paid: 3000, dueDate: '2025-11-10', cycle: 'Nov 2025' },
  ],
  payments: [
    { id: 'p1', dueId: 'd1', studentId: 's1', amount: 5400, date: '2025-11-04', mode: 'UPI', reference: 'UPI-458291', receiptNo: 'R-2025-000121', remarks: 'Paid in full' },
    { id: 'p2', dueId: 'd2', studentId: 's2', amount: 2500, date: '2025-11-05', mode: 'Cash', reference: '', receiptNo: 'R-2025-000122', remarks: 'First installment' },
    { id: 'p3', dueId: 'd4', studentId: 's4', amount: 4700, date: '2025-11-06', mode: 'Bank transfer', reference: 'NEFT-89120', receiptNo: 'R-2025-000123', remarks: 'Paid in full' },
    { id: 'p4', dueId: 'd6', studentId: 's6', amount: 3000, date: '2025-11-07', mode: 'UPI', reference: 'UPI-872610', receiptNo: 'R-2025-000124', remarks: 'Part payment' },
  ],
};

const dataKey = 'smartschool-lite-data';
const draftKey = 'smartschool-lite-student-draft';

function loadData(): SchoolData {
  try {
    const saved = localStorage.getItem(dataKey);
    if (!saved) return initialData;
    const parsed: SchoolData = JSON.parse(saved);
    if (!Array.isArray(parsed.students) || !Array.isArray(parsed.dues) || !Array.isArray(parsed.payments) || !Array.isArray(parsed.structures)) {
      throw new Error('Saved school data has an unexpected format.');
    }
    return parsed;
  } catch (error) {
    console.error('Unable to load saved school data; showing the sample workspace instead.', error);
    return initialData;
  }
}

const money = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const today = () => new Date().toLocaleDateString('en-CA');
const fullName = (student: Student) => `${student.firstName} ${student.lastName}`;

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18M16 15h.01" /><path d="M6 5V3h12v2" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2z" /><path d="M8 8h8M8 12h8M8 16h3" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5M12 15V3" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
    printer: <><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5M12 3v12" /></>,
  };
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.file}</svg>;
}

function App() {
  const [data, setData] = useState<SchoolData>(loadData);
  const [page, setPage] = useState<Page>('Dashboard');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All classes');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [dueFilter, setDueFilter] = useState('All dues');
  const [modal, setModal] = useState<'student' | 'structure' | 'payment' | 'profile' | 'receipt' | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [profileTab, setProfileTab] = useState('Profile');
  const [step, setStep] = useState(1);
  const [documentPreviews, setDocumentPreviews] = useState<{ name: string; preview: string; type: string }[]>([]);
  const [draft, setDraft] = useState(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      return saved ? JSON.parse(saved) : { firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '' };
    } catch (error) {
      console.error('Unable to load saved admission draft.', error);
      return { firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '' };
    }
  });
  const [newStructure, setNewStructure] = useState({ className: '1', cycle: 'Monthly', effectiveFrom: today(), tuition: '3500', transport: '0', activities: '0' });
  const [paymentForm, setPaymentForm] = useState({ dueId: '', amount: '', date: today(), mode: 'Cash', reference: '', remarks: '' });
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [loginEmail, setLoginEmail] = useState('olivia@greenwood.edu');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);

  useEffect(() => {
    try {
      localStorage.setItem(dataKey, JSON.stringify(data));
    } catch (error) {
      console.error('Unable to save school data locally.', error);
      setToast('Changes could not be saved on this device.');
    }
  }, [data]);
  useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch (error) {
      console.error('Unable to save admission draft locally.', error);
    }
  }, [draft]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const students = data.students;
  const filteredStudents = useMemo(() => students.filter((student) => {
    const matchesSearch = `${fullName(student)} ${student.admissionNo} ${student.parentName}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (classFilter === 'All classes' || student.className === classFilter) && (statusFilter === 'All statuses' || student.status === statusFilter);
  }), [students, search, classFilter, statusFilter]);
  const studentFor = (id: string) => students.find((student) => student.id === id);
  const dueBalance = (due: FeeDue) => Math.max(0, due.amount - due.paid);
  const totalCollected = data.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const totalPending = data.dues.reduce((sum, due) => sum + dueBalance(due), 0);
  const outstandingDues = data.dues.filter((due) => dueBalance(due) > 0);
  const openNewStudent = () => {
    setStep(1);
    setDocumentPreviews([]);
    setEditingStudent(null);
    setSelectedStudent(null);
    setModal('student');
  };
  const openStudentEdit = (student: Student) => {
    setStep(1);
    setDocumentPreviews([]);
    setEditingStudent(student);
    setDraft({
      firstName: student.firstName, lastName: student.lastName, dob: student.dob, gender: student.gender,
      className: student.className, section: student.section, parentName: student.parentName,
      parentPhone: student.parentPhone, address: student.address, documents: student.documents,
    });
    setModal('student');
  };
  const openPayment = (student?: Student, due?: FeeDue) => {
    const targetDue = due || data.dues.find((item) => dueBalance(item) > 0 && (!student || item.studentId === student.id));
    if (!targetDue) {
      setToast('This student has no outstanding dues.');
      return;
    }
    setSelectedStudent(studentFor(targetDue.studentId) || null);
    setPaymentForm({ dueId: targetDue.id, amount: String(dueBalance(targetDue)), date: today(), mode: 'Cash', reference: '', remarks: '' });
    setModal('payment');
  };
  const createStudent = () => {
    const duplicate = students.find((student) => student.id !== editingStudent?.id && student.firstName.toLowerCase() === draft.firstName.trim().toLowerCase()
      && student.lastName.toLowerCase() === draft.lastName.trim().toLowerCase()
      && student.dob === draft.dob && student.parentPhone.replace(/\D/g, '') === draft.parentPhone.replace(/\D/g, ''));
    if (duplicate) {
      setToast(`Possible duplicate: ${fullName(duplicate)} is already on the student list.`);
      return;
    }
    const admissionYear = editingStudent?.admissionYear || new Date().getFullYear();
    const student: Student = {
      ...draft, id: editingStudent?.id || `s${Date.now()}`, admissionNo: editingStudent?.admissionNo || `SSL-${admissionYear}-${String(students.length + 1).padStart(4, '0')}`,
      firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), parentName: draft.parentName.trim(),
      parentPhone: draft.parentPhone.trim(), address: draft.address.trim(), admissionYear,
      status: editingStudent?.status || 'Pending', photo: `${draft.firstName.trim().charAt(0)}${draft.lastName.trim().charAt(0)}`.toUpperCase(), documents: draft.documents || [],
    };
    setData((current) => ({ ...current, students: editingStudent ? current.students.map((item) => item.id === student.id ? student : item) : [student, ...current.students] }));
    setDraft({ firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '' });
    setDocumentPreviews([]);
    localStorage.removeItem(draftKey);
    setModal(null);
    setEditingStudent(null);
    setToast(editingStudent ? 'Student details updated.' : `Admission created: ${student.admissionNo}`);
  };
  const addStructure = (event: FormEvent) => {
    event.preventDefault();
    const components = [
      { name: 'Tuition fee', amount: Number(newStructure.tuition) || 0 },
      { name: 'Transport', amount: Number(newStructure.transport) || 0 },
      { name: 'Activities', amount: Number(newStructure.activities) || 0 },
    ].filter((item) => item.amount > 0);
    if (!components.length) {
      setToast('Add at least one fee component.');
      return;
    }
    const structure: FeeStructure = { id: `f${Date.now()}`, className: newStructure.className, cycle: newStructure.cycle as FeeStructure['cycle'], effectiveFrom: newStructure.effectiveFrom, components };
    setData((current) => ({ ...current, structures: [structure, ...current.structures] }));
    setModal(null);
    setToast(`Class ${structure.className} fee structure added.`);
  };
  const generateDues = () => {
    const monthLabel = new Date().toLocaleString('en-IN', { month: 'short', year: 'numeric' });
    const eligible = students.filter((student) => student.status === 'Approved' && !data.dues.some((due) => due.studentId === student.id && due.cycle === monthLabel));
    if (!eligible.length) {
      setToast('All approved students already have dues for this cycle.');
      return;
    }
    const added = eligible.flatMap((student) => {
      const structure = data.structures.find((item) => item.className === student.className);
      if (!structure) return [];
      return [{ id: `d${Date.now()}-${student.id}`, studentId: student.id, structureId: structure.id, amount: structure.components.reduce((sum, item) => sum + item.amount, 0), paid: 0, dueDate: `${today().slice(0, 7)}-10`, cycle: monthLabel }];
    });
    if (!added.length) {
      setToast('No fee structures match approved students. Add class fee structures first.');
      return;
    }
    setData((current) => ({ ...current, dues: [...added, ...current.dues] }));
    setToast(`${added.length} ${added.length === 1 ? 'due' : 'dues'} generated for ${monthLabel}.`);
  };
  const submitPayment = (event: FormEvent) => {
    event.preventDefault();
    const due = data.dues.find((item) => item.id === paymentForm.dueId);
    const amount = Number(paymentForm.amount);
    if (!due || amount <= 0 || amount > dueBalance(due)) {
      setToast('Enter an amount greater than zero and no more than the remaining due.');
      return;
    }
    const payment: Payment = {
      id: `p${Date.now()}`, dueId: due.id, studentId: due.studentId, amount, date: paymentForm.date,
      mode: paymentForm.mode, reference: paymentForm.reference.trim(), receiptNo: `R-${new Date().getFullYear()}-${String(data.payments.length + 1).padStart(6, '0')}`,
      remarks: paymentForm.remarks.trim(),
    };
    setData((current) => ({
      ...current,
      dues: current.dues.map((item) => item.id === due.id ? { ...item, paid: item.paid + amount } : item),
      payments: [payment, ...current.payments],
    }));
    setSelectedReceipt(payment);
    setModal('receipt');
    setToast('Payment recorded. Receipt is ready to print.');
  };
  const updateAdmissionStatus = (student: Student, status: Status) => {
    setData((current) => ({ ...current, students: current.students.map((item) => item.id === student.id ? { ...item, status } : item) }));
    setSelectedStudent({ ...student, status });
    setToast(`Admission ${status.toLowerCase()}.`);
  };
  const exportStudents = () => {
    const headers = ['Admission no', 'First name', 'Last name', 'Class', 'Section', 'Parent', 'Phone', 'Status'];
    const rows = filteredStudents.map((student) => [student.admissionNo, student.firstName, student.lastName, student.className, student.section, student.parentName, student.parentPhone, student.status]);
    const csv = [headers, ...rows].map((row) => row.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'smartschool-students.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setToast('Student list exported.');
  };

  if (!signedIn) {
    return <main className="login-screen">
      <div className="login-brand"><div className="brand-mark">S<span>.</span></div><div><strong>smartschool</strong><small>ADMIN PORTAL</small></div></div>
      <section className="login-card">
        <div className="login-school-mark">G</div>
        <span className="eyebrow">GREENWOOD ACADEMY</span>
        <h1>Welcome back</h1>
        <p>Sign in to manage your school workspace.</p>
        <form onSubmit={(event) => { event.preventDefault(); if (!loginEmail.trim() || !loginPassword) { setToast('Enter your email and password to continue.'); return; } setSignedIn(true); setLoginPassword(''); setToast('Welcome back, Olivia.'); }}>
          <label>Email address<input type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="you@school.edu" autoComplete="username" required /></label>
          <label>Password<input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" required /></label>
          <label className="remember-option"><input type="checkbox" checked={rememberDevice} onChange={(event) => setRememberDevice(event.target.checked)} /> Remember this device</label>
          <button className="button button-primary login-submit" type="submit">Sign in <Icon name="arrow" /></button>
        </form>
        <small className="login-footnote">For this frontend demo, any non-empty credentials will sign in.</small>
      </section>
      <div className="login-footer">© 2025 SmartSchool Lite <span>Secure school administration</span></div>
      {toast && <div className="toast" role="status"><span className="toast-check"><Icon name="check" /></span>{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><Icon name="close" /></button></div>}
    </main>;
  }

  const statusBadge = (status: Status) => <span className={`badge badge-${status.toLowerCase()}`}><span className="badge-dot" />{status}</span>;
  const dueStatus = (due: FeeDue) => due.paid >= due.amount ? 'Paid' : due.paid > 0 ? 'Partial' : 'Pending';
  const amountDue = (due: FeeDue) => dueBalance(due);

  return (
    <div className="app-shell">
      {mobileNav && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark">S<span>.</span></div><div><strong>smartschool</strong><small>ADMIN PORTAL</small></div></div>
        <div className="school-switch"><div className="school-avatar">G</div><div className="school-label"><strong>Greenwood Academy</strong><span>Hyderabad, Telangana</span></div><Icon name="chevron" /></div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {(['Dashboard', 'Students', 'Fee structures', 'Fee dues'] as Page[]).map((item) => (
            <button key={item} className={`nav-item ${page === item ? 'active' : ''}`} onClick={() => { setPage(item); setMobileNav(false); }}>
              <Icon name={item === 'Dashboard' ? 'grid' : item === 'Students' ? 'users' : item === 'Fee structures' ? 'wallet' : 'receipt'} />
              <span>{item}</span>
              {item === 'Students' && <span className="nav-count">{students.length}</span>}
              {item === 'Fee dues' && <span className="nav-count">{outstandingDues.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon">?</div><strong>Need a hand?</strong><p>Our team is here to help you get started.</p><button onClick={() => setToast('Help center is coming soon.')}>Visit help center <Icon name="arrow" /></button></div>
          <button className="user-profile" onClick={() => setSignedIn(false)} aria-label="Sign out Olivia Martin"><div className="avatar avatar-user">OM</div><span><strong>Olivia Martin</strong><small>Sign out</small></span><Icon name="arrow" /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Icon name="menu" /></button>
          <div className="breadcrumb"><span>Workspace</span><Icon name="chevron" /><strong>{page}</strong></div>
          <div className="topbar-right"><span className="today-label"><Icon name="calendar" /> {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span><button className="icon-button notification-button" aria-label="Notifications" onClick={() => setToast('You’re all caught up!')}><Icon name="bell" /><i /></button><div className="topbar-divider" /><div className="avatar avatar-user top-avatar">OM</div></div>
        </header>

        <div className="content">
          {page === 'Dashboard' && (
            <>
              <div className="page-heading heading-with-action"><div><div className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div><h1>Good morning, Olivia <span className="wave">✦</span></h1><p>Here’s what’s happening at your school today.</p></div><button className="button button-primary" onClick={openNewStudent}><Icon name="plus" /> Add new student</button></div>
              <section className="stats-grid" aria-label="School overview">
                <article className="stat-card"><div className="stat-top"><span>Total students</span><span className="stat-icon blue"><Icon name="users" /></span></div><strong>{students.length.toLocaleString('en-IN')}</strong><div className="stat-foot"><span className="trend-up">↑ 8.2%</span><span> vs last month</span><span className="stat-spark spark-blue">▂▅▃▆▄▇▅</span></div></article>
                <article className="stat-card"><div className="stat-top"><span>Fees collected</span><span className="stat-icon green"><Icon name="wallet" /></span></div><strong>{money(totalCollected)}</strong><div className="stat-foot"><span className="trend-up">↑ 12.5%</span><span> vs last month</span><span className="stat-spark spark-green">▂▄▃▅▄▇▆</span></div></article>
                <article className="stat-card"><div className="stat-top"><span>Pending fees</span><span className="stat-icon amber"><Icon name="receipt" /></span></div><strong>{money(totalPending)}</strong><div className="stat-foot"><span className="trend-down">↓ 2.4%</span><span> vs last month</span><span className="stat-spark spark-amber">▇▅▆▄▅▃▄</span></div></article>
                <article className="stat-card"><div className="stat-top"><span>New admissions</span><span className="stat-icon purple"><Icon name="users" /></span></div><strong>{students.filter((student) => student.status === 'Pending' || student.status === 'Verified').length}</strong><div className="stat-foot"><span className="trend-up">↑ 4 new</span><span> this month</span><span className="stat-spark spark-purple">▂▃▅▄▆▄▇</span></div></article>
              </section>
              <section className="dashboard-grid">
                <article className="panel collection-panel">
                  <div className="panel-heading"><div><h2>Fee collection</h2><p>Keep track of your school’s income</p></div><select className="select select-compact" aria-label="Collection period"><option>This month</option><option>Last month</option><option>This year</option></select></div>
                  <div className="chart-summary"><strong>{money(totalCollected)}</strong><span className="trend-up">↑ 12.5%</span><span> vs previous period</span></div>
                  <div className="chart" role="img" aria-label="Fee collection trend from May to November"><div className="chart-y-labels"><span>₹60k</span><span>₹40k</span><span>₹20k</span><span>₹0</span></div><div className="chart-body"><div className="chart-grid-lines"><i /><i /><i /><i /></div><svg viewBox="0 0 700 180" preserveAspectRatio="none" className="chart-svg"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#5572e8" stopOpacity=".2" /><stop offset="100%" stopColor="#5572e8" stopOpacity="0" /></linearGradient></defs><path d="M0 130 C45 124 48 88 100 100 S155 75 200 88 S250 115 300 92 S355 50 400 72 S455 102 500 65 S550 38 600 57 S650 24 700 31 L700 180 L0 180Z" fill="url(#area)" /><path d="M0 130 C45 124 48 88 100 100 S155 75 200 88 S250 115 300 92 S355 50 400 72 S455 102 500 65 S550 38 600 57 S650 24 700 31" fill="none" stroke="#6479e8" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg><div className="chart-months"><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span></div></div></div>
                  <div className="chart-legend"><span><i className="legend-dot collected" />Collected</span><span><i className="legend-dot previous" />Previous period</span></div>
                </article>
                <article className="panel admissions-panel">
                  <div className="panel-heading"><div><h2>Admission overview</h2><p>Student application status</p></div><button className="text-button" onClick={() => { setPage('Students'); setStatusFilter('All statuses'); }}>View all <Icon name="arrow" /></button></div>
                  <div className="admission-total"><strong>{students.length}</strong><span>total applications</span><span className="admission-avatars">{students.slice(0, 4).map((student) => <i key={student.id} className={`avatar avatar-${student.id}`}>{student.photo}</i>)}</span></div>
                  <div className="admission-bar"><i className="bar-approved" style={{ width: `${students.filter((student) => student.status === 'Approved').length / students.length * 100}%` }} /><i className="bar-verified" style={{ width: `${students.filter((student) => student.status === 'Verified').length / students.length * 100}%` }} /><i className="bar-pending" style={{ width: `${students.filter((student) => student.status === 'Pending').length / students.length * 100}%` }} /><i className="bar-rejected" style={{ width: `${students.filter((student) => student.status === 'Rejected').length / students.length * 100}%` }} /></div>
                  <div className="admission-legend"><span><i className="dot-approved" />Approved <b>{students.filter((student) => student.status === 'Approved').length}</b></span><span><i className="dot-pending" />Pending <b>{students.filter((student) => student.status === 'Pending' || student.status === 'Verified').length}</b></span><span><i className="dot-rejected" />Rejected <b>{students.filter((student) => student.status === 'Rejected').length}</b></span></div>
                  <div className="admission-note"><span className="note-icon">↗</span><span><strong>{students.filter((student) => student.status === 'Pending').length} applications</strong> are waiting for your review.</span><button onClick={() => { setPage('Students'); setStatusFilter('Pending'); }}>Review</button></div>
                </article>
              </section>
              <section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent students</h2><p>Your latest student admissions</p></div><button className="text-button" onClick={() => setPage('Students')}>View all students <Icon name="arrow" /></button></div><StudentTable students={students.slice(0, 5)} onOpen={(student) => { setSelectedStudent(student); setProfileTab('Profile'); setModal('profile'); }} compact statusBadge={statusBadge} /></section>
            </>
          )}

          {page === 'Students' && (
            <>
              <div className="page-heading heading-with-action"><div><div className="eyebrow">SCHOOL DIRECTORY</div><h1>Students</h1><p>Manage your student records and admission applications.</p></div><div className="heading-actions"><button className="button button-secondary" onClick={exportStudents}><Icon name="download" /> Export</button><button className="button button-primary" onClick={openNewStudent}><Icon name="plus" /> Add student</button></div></div>
              <section className="panel table-panel">
                <div className="table-toolbar"><div className="search-box"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, admission no..." aria-label="Search students" /></div><div className="filter-group"><select className="select" value={classFilter} onChange={(event) => setClassFilter(event.target.value)} aria-label="Filter by class"><option>All classes</option>{Array.from(new Set(students.map((student) => student.className))).sort().map((className) => <option key={className} value={className}>Class {className}</option>)}</select><select className="select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by admission status"><option>All statuses</option>{(['Pending', 'Verified', 'Approved', 'Rejected'] as Status[]).map((status) => <option key={status}>{status}</option>)}</select></div></div>
                <div className="table-meta"><span>All students <b>{filteredStudents.length}</b></span><button onClick={() => { setSearch(''); setClassFilter('All classes'); setStatusFilter('All statuses'); }}>Reset filters</button></div>
                <StudentTable students={filteredStudents} onOpen={(student) => { setSelectedStudent(student); setProfileTab('Profile'); setModal('profile'); }} statusBadge={statusBadge} />
                <div className="table-pagination"><span>Showing <strong>{filteredStudents.length ? 1 : 0}–{filteredStudents.length}</strong> of <strong>{filteredStudents.length}</strong> students</span><div><button disabled aria-label="Previous page">‹</button><button className="current-page">1</button><button disabled aria-label="Next page">›</button></div></div>
              </section>
            </>
          )}

          {page === 'Fee structures' && (
            <>
              <div className="page-heading heading-with-action"><div><div className="eyebrow">FEES & BILLING</div><h1>Fee structures</h1><p>Set up fee components for each class and billing cycle.</p></div><button className="button button-primary" onClick={() => setModal('structure')}><Icon name="plus" /> Add fee structure</button></div>
              <div className="section-intro"><span className="section-intro-icon"><Icon name="wallet" /></span><span><strong>{data.structures.length} active structures</strong><small>Effective for the 2025–26 academic year</small></span><span className="year-pill">2025–26 <Icon name="chevron" /></span></div>
              <div className="structure-grid">{data.structures.map((structure) => <article className="panel structure-card" key={structure.id}><div className="structure-top"><div className="class-tag">CLASS {structure.className}</div><button className="icon-button" aria-label={`More options for class ${structure.className}`} onClick={() => setToast('Fee structure options are coming soon.')}><Icon name="more" /></button></div><h2>Class {structure.className} fees</h2><p>{structure.cycle} billing · Effective {new Date(`${structure.effectiveFrom}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p><div className="structure-components">{structure.components.map((component) => <div key={component.name}><span>{component.name}</span><strong>{money(component.amount)}</strong></div>)}</div><div className="structure-total"><span>Total per {structure.cycle.toLowerCase().replace(/ly$/, '')}</span><strong>{money(structure.components.reduce((sum, component) => sum + component.amount, 0))}</strong></div><button className="button button-secondary button-full" onClick={() => { setPage('Fee dues'); setClassFilter(structure.className); }}>View class dues <Icon name="arrow" /></button></article>)}<button className="add-structure-card" onClick={() => setModal('structure')}><span><Icon name="plus" /></span><strong>Create a fee structure</strong><small>Add billing components for another class</small></button></div>
            </>
          )}

          {page === 'Fee dues' && (
            <>
              <div className="page-heading heading-with-action"><div><div className="eyebrow">FEES & BILLING</div><h1>Fee dues</h1><p>Track outstanding fees and record student payments.</p></div><div className="heading-actions"><button className="button button-secondary" onClick={generateDues}><Icon name="calendar" /> Generate dues</button><button className="button button-primary" onClick={() => openPayment()}><Icon name="plus" /> Record payment</button></div></div>
              <section className="due-summary"><div><span className="summary-icon summary-amber"><Icon name="receipt" /></span><span><small>Outstanding balance</small><strong>{money(totalPending)}</strong></span></div><div><span className="summary-icon summary-green"><Icon name="check" /></span><span><small>Collected to date</small><strong>{money(totalCollected)}</strong></span></div><div><span className="summary-icon summary-blue"><Icon name="users" /></span><span><small>Students with dues</small><strong>{new Set(outstandingDues.map((due) => due.studentId)).size}</strong></span></div></section>
              <section className="panel table-panel">
                <div className="table-toolbar"><div className="search-box"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student or admission no..." aria-label="Search fee dues" /></div><div className="filter-group"><select className="select" value={classFilter} onChange={(event) => setClassFilter(event.target.value)} aria-label="Filter dues by class"><option>All classes</option>{Array.from(new Set(students.map((student) => student.className))).sort().map((className) => <option key={className} value={className}>Class {className}</option>)}</select><select className="select" value={dueFilter} onChange={(event) => setDueFilter(event.target.value)} aria-label="Filter by due status"><option>All dues</option><option>Pending</option><option>Partial</option><option>Paid</option></select></div></div>
                <div className="table-meta"><span>All fee dues <b>{data.dues.filter((due) => {
                  const student = studentFor(due.studentId);
                  return student && `${fullName(student)} ${student.admissionNo}`.toLowerCase().includes(search.toLowerCase())
                    && (classFilter === 'All classes' || student.className === classFilter)
                    && (dueFilter === 'All dues' || dueStatus(due) === dueFilter);
                }).length}</b></span><button onClick={() => { setSearch(''); setClassFilter('All classes'); setDueFilter('All dues'); }}>Reset filters</button></div>
                <div className="table-scroll"><table className="data-table"><thead><tr><th>STUDENT</th><th>CLASS</th><th>BILLING CYCLE</th><th>DUE DATE</th><th>AMOUNT</th><th>REMAINING</th><th>STATUS</th><th /></tr></thead><tbody>{data.dues.filter((due) => {
                  const student = studentFor(due.studentId);
                  return student && `${fullName(student)} ${student.admissionNo}`.toLowerCase().includes(search.toLowerCase())
                    && (classFilter === 'All classes' || student.className === classFilter)
                    && (dueFilter === 'All dues' || dueStatus(due) === dueFilter);
                }).map((due) => {
                  const student = studentFor(due.studentId);
                  if (!student) return null;
                  return <tr key={due.id}><td><button className="student-cell-button" onClick={() => { setSelectedStudent(student); setProfileTab('Fees'); setModal('profile'); }}><span className={`avatar avatar-${student.id}`}>{student.photo}</span><span><strong>{fullName(student)}</strong><small>{student.admissionNo}</small></span></button></td><td>Class {student.className} · {student.section}</td><td>{due.cycle}</td><td>{new Date(`${due.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>{money(due.amount)}</td><td className={amountDue(due) ? 'amount-open' : 'amount-settled'}>{money(amountDue(due))}</td><td><span className={`badge badge-${dueStatus(due).toLowerCase()}`}><span className="badge-dot" />{dueStatus(due)}</span></td><td><button className="row-action" disabled={!amountDue(due)} onClick={() => openPayment(student, due)}>{amountDue(due) ? 'Record payment' : 'View receipt'}</button></td></tr>;
                })}</tbody></table></div>
              </section>
            </>
          )}
          <footer className="page-footer"><span>© 2025 SmartSchool Lite</span><span>Made for schools, with care <b>♥</b></span></footer>
        </div>
      </main>

      {modal === 'student' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal admission-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title"><div className="modal-heading"><div><span className="eyebrow">{editingStudent ? 'STUDENT RECORD' : 'NEW ADMISSION'}</span><h2 id="student-modal-title">{editingStudent ? 'Edit student details' : 'Add a student'}</h2><p>{editingStudent ? 'Update this student’s profile and contact details.' : 'Enter student details to create a new admission record.'}</p></div><button className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="stepper">{['Basic details', 'Parent details', 'Documents', 'Review'].map((label, index) => <div key={label} className={`stepper-item ${step === index + 1 ? 'step-active' : ''} ${step > index + 1 ? 'step-done' : ''}`}><span>{step > index + 1 ? <Icon name="check" /> : index + 1}</span><small>{label}</small></div>)}</div>
        {step === 1 && <div className="form-grid"><label>First name <b>*</b><input autoFocus value={draft.firstName} onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} placeholder="e.g. Aarav" /></label><label>Last name <b>*</b><input value={draft.lastName} onChange={(event) => setDraft({ ...draft, lastName: event.target.value })} placeholder="e.g. Sharma" /></label><label>Date of birth <b>*</b><input type="date" value={draft.dob} onChange={(event) => setDraft({ ...draft, dob: event.target.value })} /></label><label>Gender<select value={draft.gender} onChange={(event) => setDraft({ ...draft, gender: event.target.value })}><option>Female</option><option>Male</option><option>Other</option></select></label><label>Class<select value={draft.className} onChange={(event) => setDraft({ ...draft, className: event.target.value })}>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((className) => <option key={className}>{className}</option>)}</select></label><label>Section<select value={draft.section} onChange={(event) => setDraft({ ...draft, section: event.target.value })}>{['A', 'B', 'C', 'D'].map((section) => <option key={section}>{section}</option>)}</select></label></div>}
        {step === 2 && <div className="form-grid"><label>Parent / guardian name <b>*</b><input value={draft.parentName} onChange={(event) => setDraft({ ...draft, parentName: event.target.value })} placeholder="Full name" /></label><label>Phone number <b>*</b><input type="tel" value={draft.parentPhone} onChange={(event) => setDraft({ ...draft, parentPhone: event.target.value })} placeholder="10-digit mobile number" /></label><label className="field-full">Home address<textarea rows={3} value={draft.address} onChange={(event) => setDraft({ ...draft, address: event.target.value })} placeholder="Street, area, city" /></label><p className="form-hint field-full">A parent or guardian phone number helps us keep admission records unique.</p></div>}
        {step === 3 && <div className="document-step"><div className="upload-drop"><span><Icon name="upload" /></span><strong>Upload student documents</strong><small>Birth certificate, transfer certificate, or student photo</small><label className="button button-secondary upload-button"><Icon name="plus" /> Choose files<input type="file" accept="image/*,.pdf" multiple onChange={async (event) => { const files = Array.from(event.target.files || []); if (!files.length) return; try { const previews = await Promise.all(files.map(async (file) => ({ name: file.name, type: file.type, preview: file.type.startsWith('image/') ? await compressImage(file) : '' }))); setDocumentPreviews((current) => [...current, ...previews]); setDraft({ ...draft, documents: [...(draft.documents || []), ...files.map((file) => file.name)] }); } catch (error) { console.error('Unable to prepare selected documents.', error); setToast('One or more files could not be previewed. Please try another file.'); } event.target.value = ''; }} /></label><small>Images are compressed for a faster upload · PDF up to 5 MB</small></div>{draft.documents?.length > 0 && <div className="uploaded-files">{draft.documents.map((name: string, index: number) => { const preview = documentPreviews.find((item) => item.name === name); return <div key={`${name}-${index}`}>{preview?.preview ? <img className="document-thumb" src={preview.preview} alt={`Compressed preview of ${name}`} /> : <Icon name="file" />}{name}<span>Ready</span></div>; })}</div>}<div className="consent-note"><span>i</span><p>Aadhaar is optional. Only upload identity documents with parent or guardian consent.</p></div></div>}
        {step === 4 && <div className="review-card"><div className="review-student"><span className="avatar avatar-new">{(draft.firstName.charAt(0) + draft.lastName.charAt(0)).toUpperCase() || 'ST'}</span><span><strong>{draft.firstName} {draft.lastName}</strong><small>Class {draft.className} · Section {draft.section}</small></span><span className={`badge badge-${(editingStudent?.status || 'Pending').toLowerCase()}`}><i className="badge-dot" />{editingStudent?.status || 'Pending'}</span></div><div><span>Date of birth</span><strong>{draft.dob || '—'}</strong></div><div><span>Parent / guardian</span><strong>{draft.parentName || '—'}</strong></div><div><span>Phone number</span><strong>{draft.parentPhone || '—'}</strong></div><div><span>Documents</span><strong>{draft.documents?.length || 0} uploaded</strong></div></div>}
        <div className="modal-footer"><button className="button button-secondary" onClick={() => step === 1 ? setModal(null) : setStep(step - 1)}>{step === 1 ? 'Cancel' : 'Back'}</button>{step < 4 ? <button className="button button-primary" onClick={() => { if (step === 1 && (!draft.firstName.trim() || !draft.lastName.trim() || !draft.dob)) { setToast('Please complete the required student details.'); return; } if (step === 2 && (!draft.parentName.trim() || !draft.parentPhone.trim())) { setToast('Please enter a parent name and phone number.'); return; } setStep(step + 1); }}>Continue <Icon name="arrow" /></button> : <button className="button button-primary" onClick={createStudent}><Icon name="check" /> {editingStudent ? 'Save changes' : 'Submit admission'}</button>}</div>
      </section></div>}

      {modal === 'structure' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal structure-modal" onSubmit={addStructure} role="dialog" aria-modal="true" aria-labelledby="structure-modal-title"><div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="structure-modal-title">New fee structure</h2><p>Set the fee amounts for a class.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label>Class<select value={newStructure.className} onChange={(event) => setNewStructure({ ...newStructure, className: event.target.value })}>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((className) => <option key={className}>{className}</option>)}</select></label><label>Billing cycle<select value={newStructure.cycle} onChange={(event) => setNewStructure({ ...newStructure, cycle: event.target.value })}><option>Monthly</option><option>Quarterly</option><option>Annual</option></select></label><label>Tuition fee <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.tuition} onChange={(event) => setNewStructure({ ...newStructure, tuition: event.target.value })} /></span></label><label>Transport <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.transport} onChange={(event) => setNewStructure({ ...newStructure, transport: event.target.value })} /></span></label><label>Activities <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.activities} onChange={(event) => setNewStructure({ ...newStructure, activities: event.target.value })} /></span></label><label>Effective from<input type="date" value={newStructure.effectiveFrom} onChange={(event) => setNewStructure({ ...newStructure, effectiveFrom: event.target.value })} /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> Save structure</button></div></form></div>}

      {modal === 'payment' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal payment-modal" onSubmit={submitPayment} role="dialog" aria-modal="true" aria-labelledby="payment-modal-title"><div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="payment-modal-title">Record a payment</h2><p>Save a payment and generate a receipt for this student.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div>{selectedStudent && <div className="payment-student"><span className={`avatar avatar-${selectedStudent.id}`}>{selectedStudent.photo}</span><span><strong>{fullName(selectedStudent)}</strong><small>{selectedStudent.admissionNo} · Class {selectedStudent.className}</small></span><span className="payment-balance">{money(data.dues.find((due) => due.id === paymentForm.dueId) ? dueBalance(data.dues.find((due) => due.id === paymentForm.dueId) as FeeDue) : 0)}<small>remaining</small></span></div>}<div className="form-grid"><label className="field-full">Fee due<select value={paymentForm.dueId} onChange={(event) => { const due = data.dues.find((item) => item.id === event.target.value); setPaymentForm({ ...paymentForm, dueId: event.target.value, amount: due ? String(dueBalance(due)) : '' }); const student = due ? studentFor(due.studentId) : null; setSelectedStudent(student || null); }} required>{data.dues.filter((due) => dueBalance(due) > 0).map((due) => { const student = studentFor(due.studentId); return student ? <option key={due.id} value={due.id}>{fullName(student)} · {due.cycle} · Balance {money(dueBalance(due))}</option> : null; })}</select></label><label>Amount received <span className="input-prefix"><i>₹</i><input type="number" min="1" max={data.dues.find((due) => due.id === paymentForm.dueId) ? dueBalance(data.dues.find((due) => due.id === paymentForm.dueId) as FeeDue) : undefined} value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} required /></span><small className="field-note">Partial payments are accepted.</small></label><label>Payment date<input type="date" value={paymentForm.date} onChange={(event) => setPaymentForm({ ...paymentForm, date: event.target.value })} required /></label><label>Payment mode<select value={paymentForm.mode} onChange={(event) => setPaymentForm({ ...paymentForm, mode: event.target.value })}><option>Cash</option><option>UPI</option><option>Bank transfer</option></select></label><label>Reference number <span className="optional">(optional)</span><input value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} placeholder="Transaction ID" /></label><label className="field-full">Remarks <span className="optional">(optional)</span><input value={paymentForm.remarks} onChange={(event) => setPaymentForm({ ...paymentForm, remarks: event.target.value })} placeholder="Add a note about this payment" /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="receipt" /> Record & generate receipt</button></div></form></div>}

      {modal === 'receipt' && selectedReceipt && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title"><div className="receipt-toolbar"><span>Payment receipt</span><div><button className="button button-secondary" onClick={() => window.print()}><Icon name="printer" /> Print</button><button className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div></div><div className="receipt-paper"><div className="receipt-school-mark"><div className="brand-mark">S<span>.</span></div><div><strong>GREENWOOD ACADEMY</strong><small>Hyderabad, Telangana</small></div></div><div className="receipt-title"><span>OFFICIAL PAYMENT RECEIPT</span><h2 id="receipt-title">{selectedReceipt.receiptNo}</h2><small>Paid on {new Date(`${selectedReceipt.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small></div><div className="receipt-student"><div><small>RECEIVED FROM</small><strong>{studentFor(selectedReceipt.studentId) ? fullName(studentFor(selectedReceipt.studentId) as Student) : 'Student'}</strong><span>{studentFor(selectedReceipt.studentId)?.admissionNo} · Class {studentFor(selectedReceipt.studentId)?.className}</span></div><div><small>PAYMENT METHOD</small><strong>{selectedReceipt.mode}</strong>{selectedReceipt.reference && <span>Ref: {selectedReceipt.reference}</span>}</div></div><div className="receipt-line"><span>Fee payment · {data.dues.find((due) => due.id === selectedReceipt.dueId)?.cycle}</span><strong>{money(selectedReceipt.amount)}</strong></div><div className="receipt-total"><span>Amount received</span><strong>{money(selectedReceipt.amount)}</strong></div><div className="receipt-words">Amount in words: <strong>{numberToWords(selectedReceipt.amount)} rupees only</strong></div><div className="receipt-bottom"><span>Thank you for your payment.</span><div><i />Authorized signature</div></div></div><div className="modal-footer"><button className="button button-secondary" onClick={() => setModal(null)}>Close</button><button className="button button-primary" onClick={() => window.print()}><Icon name="printer" /> Print receipt</button></div></section></div>}

      {modal === 'profile' && selectedStudent && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title"><div className="profile-cover"><button className="icon-button profile-close" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button><span className={`avatar profile-avatar avatar-${selectedStudent.id}`}>{selectedStudent.photo}</span></div><div className="profile-head"><div><h2 id="profile-title">{fullName(selectedStudent)}</h2><p>{selectedStudent.admissionNo} · Class {selectedStudent.className} - {selectedStudent.section}</p></div>{statusBadge(selectedStudent.status)}</div><div className="profile-tabs">{['Profile', 'Documents', 'Fees'].map((tab) => <button key={tab} className={profileTab === tab ? 'selected' : ''} onClick={() => setProfileTab(tab)}>{tab}{tab === 'Documents' && <span>{selectedStudent.documents.length}</span>}</button>)}</div><div className="profile-content">{profileTab === 'Profile' && <><div className="profile-section-title">Student information</div><div className="profile-detail-grid"><div><small>Date of birth</small><strong>{new Date(`${selectedStudent.dob}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong></div><div><small>Gender</small><strong>{selectedStudent.gender}</strong></div><div><small>Admission year</small><strong>{selectedStudent.admissionYear}</strong></div><div><small>Admission status</small><strong>{selectedStudent.status}</strong></div></div><div className="profile-section-title">Parent / guardian</div><div className="profile-detail-grid"><div><small>Full name</small><strong>{selectedStudent.parentName}</strong></div><div><small>Phone number</small><strong>{selectedStudent.parentPhone}</strong></div><div className="detail-wide"><small>Home address</small><strong>{selectedStudent.address || '—'}</strong></div></div></>}
          {profileTab === 'Documents' && <><div className="profile-section-title">Uploaded documents</div>{selectedStudent.documents.length ? selectedStudent.documents.map((document, index) => <div className="profile-document" key={`${document}-${index}`}><span><Icon name="file" /></span><div><strong>{document}</strong><small>Uploaded with admission application</small></div><span className="document-ready"><Icon name="check" /> Ready</span></div>) : <div className="empty-documents"><Icon name="upload" /><strong>No documents uploaded yet</strong><small>Documents added during admission will appear here.</small></div>}</>}
          {profileTab === 'Fees' && <><div className="fees-tab-top"><div><small>OUTSTANDING BALANCE</small><strong>{money(data.dues.filter((due) => due.studentId === selectedStudent.id).reduce((sum, due) => sum + dueBalance(due), 0))}</strong></div><button className="button button-primary" onClick={() => openPayment(selectedStudent)}><Icon name="plus" /> Record payment</button></div><div className="profile-section-title">Fee dues</div>{data.dues.filter((due) => due.studentId === selectedStudent.id).map((due) => <div className="profile-due-row" key={due.id}><span><strong>{due.cycle}</strong><small>Due {new Date(`${due.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></span><span><strong>{money(due.amount)}</strong><small>{money(dueBalance(due))} remaining</small></span><span className={`badge badge-${dueStatus(due).toLowerCase()}`}><i className="badge-dot" />{dueStatus(due)}</span></div>)}<div className="profile-section-title">Payment history</div>{data.payments.filter((payment) => payment.studentId === selectedStudent.id).map((payment) => <button className="profile-payment-row" key={payment.id} onClick={() => { setSelectedReceipt(payment); setModal('receipt'); }}><span className="payment-check"><Icon name="check" /></span><span><strong>{payment.receiptNo}</strong><small>{payment.mode} · {new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><strong>{money(payment.amount)}</strong><Icon name="chevron" /></button>)}</>}
        </div><div className="profile-footer"><button className="button button-secondary" onClick={() => openStudentEdit(selectedStudent)}>Edit details</button>{selectedStudent.status !== 'Approved' && selectedStudent.status !== 'Rejected' ? <><button className="button button-secondary" onClick={() => updateAdmissionStatus(selectedStudent, 'Rejected')}>Reject application</button><button className="button button-primary" onClick={() => updateAdmissionStatus(selectedStudent, selectedStudent.status === 'Pending' ? 'Verified' : 'Approved')}><Icon name="check" /> {selectedStudent.status === 'Pending' ? 'Mark as verified' : 'Approve admission'}</button></> : <button className="button button-primary" onClick={() => setModal(null)}>Close profile</button>}</div></section></div>}

      {toast && <div className="toast" role="status"><span className="toast-check"><Icon name="check" /></span>{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><Icon name="close" /></button></div>}
      <div className="online-indicator"><i /> Changes saved on this device</div>
    </div>
  );
}

function StudentTable({ students, onOpen, compact = false, statusBadge }: { students: Student[]; onOpen: (student: Student) => void; compact?: boolean; statusBadge: (status: Status) => React.ReactNode }) {
  return <div className="table-scroll"><table className={`data-table ${compact ? 'compact-table' : ''}`}><thead><tr><th>STUDENT</th><th>CLASS</th><th>PARENT / GUARDIAN</th><th>ADMISSION DATE</th><th>STATUS</th><th /></tr></thead><tbody>{students.map((student) => <tr key={student.id}><td><button className="student-cell-button" onClick={() => onOpen(student)}><span className={`avatar avatar-${student.id}`}>{student.photo}</span><span><strong>{fullName(student)}</strong><small>{student.admissionNo}</small></span></button></td><td>Class {student.className} <span className="muted">·</span> {student.section}</td><td><span className="parent-cell"><strong>{student.parentName}</strong><small>{student.parentPhone}</small></span></td><td>{new Date(`${student.admissionYear}-04-01T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>{statusBadge(student.status)}</td><td><button className="row-action" onClick={() => onOpen(student)}>View details</button></td></tr>)}</tbody>{students.length === 0 && <tbody><tr><td className="empty-state" colSpan={6}><strong>No students found</strong><span>Try changing your search or filters.</span></td></tr></tbody>}</table></div>;
}

function numberToWords(value: number) {
  if (value === 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const chunk = (num: number): string => {
    if (num < 20) return ones[num];
    if (num < 100) return `${tens[Math.floor(num / 10)]} ${ones[num % 10]}`.trim();
    return `${ones[Math.floor(num / 100)]} Hundred ${chunk(num % 100)}`.trim();
  };
  const parts: string[] = [];
  const crore = Math.floor(value / 10000000);
  const lakh = Math.floor((value % 10000000) / 100000);
  const thousand = Math.floor((value % 100000) / 1000);
  const rest = value % 1000;
  if (crore) parts.push(`${chunk(crore)} Crore`);
  if (lakh) parts.push(`${chunk(lakh)} Lakh`);
  if (thousand) parts.push(`${chunk(thousand)} Thousand`);
  if (rest) parts.push(chunk(rest));
  return parts.join(' ');
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}.`));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error(`Unable to preview ${file.name}.`));
      image.onload = () => {
        const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Image compression is not available in this browser.'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default App;
