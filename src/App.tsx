import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { ApiError, api, getAccessToken, setAccessToken } from './api';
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

const draftKey = 'smartschool-lite-student-draft';

function loadData(): SchoolData {
  return { students: [], structures: [], dues: [], payments: [] };
}

const money = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const fullName = (student: Student) => `${student.firstName} ${student.lastName}`;

type ApiRecord = Record<string, unknown>;

function asRecord(value: unknown): ApiRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as ApiRecord : {};
}

function getValue(record: ApiRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

function asText(value: unknown, fallback = ''): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

function asAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function recordsFrom(value: unknown, keys: string[] = []): ApiRecord[] {
  if (Array.isArray(value)) return value.map(asRecord);
  const record = asRecord(value);
  for (const key of [...keys, 'items', 'results', 'data']) {
    const items = record[key];
    if (Array.isArray(items)) return items.map(asRecord);
    if (items && typeof items === 'object') {
      const nested = recordsFrom(items, keys);
      if (nested.length) return nested;
    }
  }
  return [];
}

function recordFrom(value: unknown, ...keys: string[]): ApiRecord {
  let record = asRecord(value);
  for (let depth = 0; depth < 4; depth += 1) {
    let nestedRecord: ApiRecord | null = null;
    for (const key of [...keys, 'data']) {
      const nested = record[key];
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        nestedRecord = nested as ApiRecord;
        break;
      }
    }
    if (!nestedRecord) break;
    record = nestedRecord;
  }
  return record;
}

function mapStudent(value: unknown): Student {
  const record = asRecord(value);
  const firstName = asText(getValue(record, 'first_name', 'firstName'));
  const lastName = asText(getValue(record, 'last_name', 'lastName'));
  const status = asText(record.status, 'pending').toLowerCase();
  const rawDocuments = getValue(record, 'documents');
  const admissionNo = asText(getValue(record, 'admission_no', 'admissionNo'));
  const year = Number(getValue(record, 'admission_year', 'admissionYear')) || Number(admissionNo.match(/\d{4}/)?.[0]) || new Date().getFullYear();
  return {
    id: asText(getValue(record, 'student_id', 'id')),
    admissionNo,
    firstName,
    lastName,
    dob: asText(getValue(record, 'dob', 'date_of_birth')),
    gender: asText(record.gender, 'Other').replace(/^./, (letter) => letter.toUpperCase()),
    className: asText(getValue(record, 'class', 'class_name')),
    section: asText(record.section),
    parentName: asText(getValue(record, 'parent_name', 'guardian_name')),
    parentPhone: asText(getValue(record, 'parent_phone', 'guardian_phone')),
    address: asText(record.address),
    admissionYear: year,
    status: status === 'approved' ? 'Approved' : status === 'verified' ? 'Verified' : status === 'rejected' ? 'Rejected' : 'Pending',
    photo: `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || 'ST',
    documents: Array.isArray(rawDocuments) ? rawDocuments.map((item) => typeof item === 'string' ? item : asText(getValue(asRecord(item), 'doc_type', 'document_type', 'name'))) : [],
  };
}

function mapStructure(value: unknown): FeeStructure {
  const record = asRecord(value);
  const components = Array.isArray(record.components) ? record.components.map((item) => {
    const component = asRecord(item);
    return { name: asText(component.name), amount: asAmount(component.amount) };
  }) : [];
  const billingCycle = asText(getValue(record, 'billing_cycle', 'cycle'), 'monthly').toLowerCase();
  return {
    id: asText(getValue(record, 'structure_id', 'id')),
    className: asText(getValue(record, 'class', 'class_name')),
    cycle: billingCycle === 'quarterly' ? 'Quarterly' : billingCycle === 'annual' ? 'Annual' : 'Monthly',
    components,
    effectiveFrom: asText(getValue(record, 'effective_from', 'effectiveFrom')),
  };
}

function mapDue(value: unknown): FeeDue {
  const record = asRecord(value);
  const amount = asAmount(getValue(record, 'amount', 'amount_due', 'total_amount'));
  const status = asText(record.status).toLowerCase();
  const paid = asAmount(getValue(record, 'paid', 'amount_paid', 'paid_amount')) || (status === 'paid' ? amount : 0);
  return {
    id: asText(getValue(record, 'due_id', 'id')),
    studentId: asText(getValue(record, 'student_id', 'studentId')),
    structureId: asText(getValue(record, 'structure_id', 'structureId')),
    amount,
    paid,
    dueDate: asText(getValue(record, 'due_date', 'dueDate')),
    cycle: asText(getValue(record, 'cycle_label', 'cycle')),
  };
}

function mapPayment(value: unknown): Payment {
  const record = asRecord(value);
  return {
    id: asText(getValue(record, 'payment_id', 'id')),
    dueId: asText(getValue(record, 'due_id', 'dueId')),
    studentId: asText(getValue(record, 'student_id', 'studentId')),
    amount: asAmount(getValue(record, 'amount_paid', 'amount')),
    date: asText(getValue(record, 'payment_date', 'date')),
    mode: asText(record.mode),
    reference: asText(record.reference),
    receiptNo: asText(getValue(record, 'receipt_no', 'receiptNo')),
    remarks: asText(record.remarks),
  };
}

async function loadSchoolData(): Promise<SchoolData> {
  const studentRecords: ApiRecord[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const records = recordsFrom(await api.listStudents({ page, size: 100 }), ['students']);
    studentRecords.push(...records);
    if (records.length < 100) break;
  }
  const [structurePayload, duePayload] = await Promise.all([api.listFeeStructures(), api.listFeeDues()]);
  const students = studentRecords.map(mapStudent);
  const dues = recordsFrom(duePayload, ['dues']).map(mapDue);
  const paymentPayloads = await Promise.all(dues.map((due) => api.listDuePayments(due.id)));
  const payments = paymentPayloads.flatMap((payload) => recordsFrom(payload, ['payments'])).map(mapPayment);
  const paymentTotals = payments.reduce<Record<string, number>>((totals, payment) => {
    totals[payment.dueId] = (totals[payment.dueId] || 0) + payment.amount;
    return totals;
  }, {});
  return {
    students,
    structures: recordsFrom(structurePayload, ['structures']).map(mapStructure),
    dues: dues.map((due) => ({ ...due, paid: Math.max(due.paid, paymentTotals[due.id] || 0) })),
    payments,
  };
}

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
  const [dataLoading, setDataLoading] = useState(Boolean(getAccessToken()));
  const [apiSummary, setApiSummary] = useState<{ collected: number | null; pending: number | null }>({ collected: null, pending: null });
  const [directoryStudents, setDirectoryStudents] = useState<Student[] | null>(null);
  const [page, setPage] = useState<Page>('Dashboard');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All classes');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [dueFilter, setDueFilter] = useState('All dues');
  const [modal, setModal] = useState<'student' | 'structure' | 'payment' | 'profile' | 'receipt' | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedDocuments, setSelectedDocuments] = useState<ApiRecord[]>([]);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [profileTab, setProfileTab] = useState('Profile');
  const [step, setStep] = useState(1);
  const [documentPreviews, setDocumentPreviews] = useState<{ name: string; preview: string; type: string }[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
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
  const [editingStructure, setEditingStructure] = useState<FeeStructure | null>(null);
  const [paymentForm, setPaymentForm] = useState({ dueId: '', amount: '', date: today(), mode: 'Cash', reference: '', remarks: '' });
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [signedIn, setSignedIn] = useState(Boolean(getAccessToken()));
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const selectedStudentId = selectedStudent?.id;

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    setDataLoading(true);
    loadSchoolData().then((schoolData) => {
      if (active) setData(schoolData);
    }).catch((error: unknown) => {
      if (!active) return;
      const message = error instanceof Error ? error.message : 'Unable to load school data.';
      setToast(message);
      if (error instanceof ApiError && error.status === 401) {
        setAccessToken('');
        setSignedIn(false);
      }
    }).finally(() => {
      if (active) setDataLoading(false);
    });
    return () => { active = false; };
  }, [signedIn]);
  useEffect(() => {
    if (!signedIn || page !== 'Students') {
      setDirectoryStudents(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      api.listStudents({
        q: search.trim() || undefined,
        className: classFilter === 'All classes' ? undefined : classFilter,
        status: statusFilter === 'All statuses' ? undefined : statusFilter,
        page: 1,
        size: 100,
      }).then((payload) => {
        if (active) setDirectoryStudents(recordsFrom(payload, ['students']).map(mapStudent));
      }).catch((error: unknown) => {
        if (active) setToast(error instanceof Error ? error.message : 'Unable to search students.');
      });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, search, classFilter, statusFilter, signedIn]);
  useEffect(() => {
    if (!signedIn || modal !== 'profile' || !selectedStudentId) return;
    let active = true;
    Promise.all([api.getStudent(selectedStudentId), api.listStudentDocuments(selectedStudentId)]).then(([profile, documents]) => {
      if (!active) return;
      const profileRecord = recordFrom(profile, 'student');
      setSelectedStudent((current) => current && current.id === selectedStudentId
        ? { ...current, ...mapStudent({ ...current, ...profileRecord }) }
        : current);
      setSelectedDocuments(recordsFrom(documents, ['documents']));
    }).catch((error: unknown) => {
      if (active) setToast(error instanceof Error ? error.message : 'Unable to load the student profile.');
    });
    return () => { active = false; };
  }, [signedIn, modal, selectedStudentId]);
  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const now = new Date();
    const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    api.getFeeSummary(from, today()).then((value) => {
      if (!active) return;
      const record = asRecord(getValue(asRecord(value), 'data') || value);
      const collected = getValue(record, 'total_collected', 'collected_amount', 'fees_collected');
      const pending = getValue(record, 'total_pending', 'pending_amount', 'pending_fees');
      setApiSummary({
        collected: collected === undefined ? null : asAmount(collected),
        pending: pending === undefined ? null : asAmount(pending),
      });
    }).catch((error: unknown) => {
      if (active) setToast(error instanceof Error ? error.message : 'Unable to load fee summary.');
    });
    return () => { active = false; };
  }, [signedIn]);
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
  const filteredStudents = useMemo(() => (directoryStudents || students).filter((student) => {
    const matchesSearch = `${fullName(student)} ${student.admissionNo} ${student.parentName}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (classFilter === 'All classes' || student.className === classFilter) && (statusFilter === 'All statuses' || student.status === statusFilter);
  }), [students, directoryStudents, search, classFilter, statusFilter]);
  const studentFor = (id: string) => students.find((student) => student.id === id);
  const dueBalance = (due: FeeDue) => Math.max(0, due.amount - due.paid);
  const totalCollected = apiSummary.collected ?? data.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const totalPending = apiSummary.pending ?? data.dues.reduce((sum, due) => sum + dueBalance(due), 0);
  const outstandingDues = data.dues.filter((due) => dueBalance(due) > 0);
  const openNewStudent = () => {
    setStep(1);
    setDocumentPreviews([]);
    setPendingFiles([]);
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
  const openStructureForm = (structure?: FeeStructure) => {
    setEditingStructure(structure || null);
    setNewStructure({
      className: structure?.className || '1',
      cycle: structure?.cycle || 'Monthly',
      effectiveFrom: structure?.effectiveFrom || today(),
      tuition: String(structure ? structure.components.find((item) => item.name.toLowerCase().includes('tuition'))?.amount || 0 : 3500),
      transport: String(structure?.components.find((item) => item.name.toLowerCase().includes('transport'))?.amount || 0),
      activities: String(structure?.components.find((item) => item.name.toLowerCase().includes('activit'))?.amount || 0),
    });
    setModal('structure');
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
  const createStudent = async () => {
    const duplicate = students.find((student) => student.id !== editingStudent?.id && student.firstName.toLowerCase() === draft.firstName.trim().toLowerCase()
      && student.lastName.toLowerCase() === draft.lastName.trim().toLowerCase()
      && student.dob === draft.dob && student.parentPhone.replace(/\D/g, '') === draft.parentPhone.replace(/\D/g, ''));
    if (duplicate) {
      setToast(`Possible duplicate: ${fullName(duplicate)} is already on the student list.`);
      return;
    }
    const admissionYear = editingStudent?.admissionYear || new Date().getFullYear();
    const payload = {
      first_name: draft.firstName.trim(),
      last_name: draft.lastName.trim(),
      dob: draft.dob,
      gender: draft.gender.toLowerCase(),
      class: draft.className,
      section: draft.section,
      parent_name: draft.parentName.trim(),
      parent_phone: draft.parentPhone.trim(),
      address: draft.address.trim(),
      admission_year: admissionYear,
    };
    let response: unknown;
    try {
      response = editingStudent ? await api.updateStudent(editingStudent.id, payload) : await api.createStudent(payload);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to save the student record.');
      return;
    }
    const saved = mapStudent({ ...payload, ...(editingStudent || {}), ...recordFrom(response, 'student') });
    if (!saved.id) {
      setToast('The API saved no student identifier in its response. Please refresh the student list.');
      return;
    }
    let uploadError = '';
    const addedDocuments: string[] = [];
    for (const file of pendingFiles) {
      try {
        const name = file.name.toLowerCase();
        const docType = /aadhaar|aadhar/.test(name) ? 'aadhar' : /\btc\b|transfer/.test(name) ? 'tc' : /photo|portrait/.test(name) ? 'photo' : 'birth_certificate';
        await api.uploadStudentDocument(saved.id, docType, file);
        addedDocuments.push(file.name);
      } catch (error) {
        uploadError = error instanceof Error ? error.message : 'Unable to upload a student document.';
        break;
      }
    }
    const student: Student = {
      ...saved,
      admissionNo: saved.admissionNo || editingStudent?.admissionNo || '',
      status: editingStudent?.status || saved.status,
      documents: [...(editingStudent?.documents || []), ...addedDocuments],
    };
    setData((current) => ({
      ...current,
      students: editingStudent
        ? current.students.map((item) => item.id === student.id ? student : item)
        : [student, ...current.students],
    }));
    setDraft({ firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '' });
    setDocumentPreviews([]);
    setPendingFiles([]);
    localStorage.removeItem(draftKey);
    setModal(null);
    setEditingStudent(null);
    setToast(uploadError
      ? `Student record saved, but a document could not be uploaded: ${uploadError}`
      : editingStudent ? 'Student details updated.' : `Admission created: ${student.admissionNo}`);
  };
  const addStructure = async (event: FormEvent) => {
    event.preventDefault();
    const components = [
      { name: 'tuition', amount: Number(newStructure.tuition) || 0 },
      { name: 'transport', amount: Number(newStructure.transport) || 0 },
      { name: 'activities', amount: Number(newStructure.activities) || 0 },
    ].filter((item) => item.amount > 0);
    if (editingStructure) {
      components.push(...editingStructure.components.filter((component) => !/tuition|transport|activit/i.test(component.name)));
    }
    if (!components.length) {
      setToast('Add at least one fee component.');
      return;
    }
    const payload = {
      class: newStructure.className,
      billing_cycle: newStructure.cycle.toLowerCase(),
      components,
      effective_from: newStructure.effectiveFrom,
      effective_to: null,
    };
    let response: unknown;
    try {
      response = editingStructure
        ? await api.updateFeeStructure(editingStructure.id, payload)
        : await api.createFeeStructure(payload);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to create the fee structure.');
      return;
    }
    const structure = mapStructure({ ...payload, ...(editingStructure || {}), ...recordFrom(response, 'structure') });
    if (!structure.id) {
      setToast('The API saved no fee structure identifier in its response.');
      return;
    }
    setData((current) => ({
      ...current,
      structures: editingStructure
        ? current.structures.map((item) => item.id === structure.id ? structure : item)
        : [structure, ...current.structures],
    }));
    setModal(null);
    setEditingStructure(null);
    setToast(editingStructure ? `Class ${structure.className} fee structure updated.` : `Class ${structure.className} fee structure added.`);
  };
  const generateDues = async () => {
    const now = new Date();
    const monthLabel = `${now.toLocaleString('en-IN', { month: 'short' })}-${now.getFullYear()}`;
    const eligible = students.filter((student) => student.status === 'Approved' && !data.dues.some((due) => due.studentId === student.id && due.cycle.replace(' ', '-') === monthLabel));
    if (!eligible.length) {
      setToast('All approved students already have dues for this cycle.');
      return;
    }
    const pending = eligible.map((student) => {
      const structure = data.structures.find((item) => item.className === student.className);
      return structure ? { student, structure } : null;
    }).filter((item): item is { student: Student; structure: FeeStructure } => item !== null);
    if (!pending.length) {
      setToast('No fee structures match approved students. Add class fee structures first.');
      return;
    }
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const dueDate = `${today().slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;
    const added: FeeDue[] = [];
    let failure = '';
    for (const { student, structure } of pending) {
      try {
        const response = await api.generateFeeDue({
          student_id: student.id,
          structure_id: structure.id,
          due_date: dueDate,
          cycle_label: monthLabel,
        });
        const due = mapDue({
          student_id: student.id,
          structure_id: structure.id,
          due_date: dueDate,
          cycle_label: monthLabel,
          amount: structure.components.reduce((sum, component) => sum + component.amount, 0),
          ...recordFrom(response, 'due'),
        });
        if (!due.id) throw new Error('The API did not return a fee due identifier.');
        added.push(due);
      } catch (error) {
        failure = error instanceof Error ? error.message : 'Unable to generate a fee due.';
        break;
      }
    }
    if (added.length) {
      setData((current) => ({ ...current, dues: [...added, ...current.dues] }));
    }
    setToast(failure
      ? `${added.length} dues generated; remaining requests stopped: ${failure}`
      : `${added.length} ${added.length === 1 ? 'due' : 'dues'} generated for ${monthLabel}.`);
  };
  const submitPayment = async (event: FormEvent) => {
    event.preventDefault();
    const due = data.dues.find((item) => item.id === paymentForm.dueId);
    const amount = Number(paymentForm.amount);
    if (!due || amount <= 0 || amount > dueBalance(due)) {
      setToast('Enter an amount greater than zero and no more than the remaining due.');
      return;
    }
    const payload = {
      due_id: due.id,
      student_id: due.studentId,
      amount_paid: amount,
      payment_date: paymentForm.date,
      mode: paymentForm.mode.toLowerCase(),
      reference: paymentForm.reference.trim(),
      remarks: paymentForm.remarks.trim(),
    };
    let response: unknown;
    try {
      response = await api.createPayment(payload);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to record the payment.');
      return;
    }
    const payment = mapPayment({ ...payload, ...recordFrom(response, 'payment') });
    if (!payment.id || !payment.receiptNo) {
      setToast('Payment response is missing its payment or receipt number.');
      return;
    }
    setData((current) => ({
      ...current,
      dues: current.dues.map((item) => item.id === due.id ? { ...item, paid: item.paid + amount } : item),
      payments: [payment, ...current.payments],
    }));
    setSelectedReceipt(payment);
    setModal('receipt');
    setToast('Payment recorded. Receipt is ready to print.');
  };
  const updateAdmissionStatus = async (student: Student, status: Status) => {
    try {
      const response = await api.updateStudentStatus(student.id, status);
      const updated = { ...mapStudent({ ...student, ...recordFrom(response, 'student') }), ...student, status };
      setData((current) => ({ ...current, students: current.students.map((item) => item.id === student.id ? updated : item) }));
      setSelectedStudent(updated);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to update admission status.');
      return;
    }
    setToast(`Admission ${status.toLowerCase()}.`);
  };
  const downloadStudentDocument = async (document: ApiRecord) => {
    const documentId = asText(getValue(document, 'document_id', 'id'));
    if (!selectedStudent || !documentId) {
      setToast('This document does not include a downloadable document identifier.');
      return;
    }
    try {
      const blob = await api.downloadStudentDocument(selectedStudent.id, documentId);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = asText(getValue(document, 'file_name', 'name'), 'student-document');
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to download the student document.');
    }
  };
  const downloadPaymentReceipt = async (payment: Payment) => {
    try {
      const blob = await api.downloadPaymentReceipt(payment.id);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = `${payment.receiptNo || payment.id}-receipt.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to download the payment receipt.');
    }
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

  if (signedIn && dataLoading) {
    return <main className="login-screen"><section className="login-card"><h1>Loading school workspace…</h1><p>Connecting to the SmartSchool API.</p></section></main>;
  }

  if (!signedIn) {
    return <main className="login-screen">
      <div className="login-brand"><div className="brand-mark">S<span>.</span></div><div><strong>smartschool</strong><small>ADMIN PORTAL</small></div></div>
      <section className="login-card">
        <div className="login-school-mark">G</div>
        <span className="eyebrow">GREENWOOD ACADEMY</span>
        <h1>Welcome back</h1>
        <p>Sign in to manage your school workspace.</p>
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (!loginEmail.trim() || !loginPassword) { setToast('Enter your email and password to continue.'); return; }
          try {
            const result = await api.login(loginEmail.trim(), loginPassword);
            if (!result.token) throw new Error('The API login response did not include a token.');
            setAccessToken(result.token, rememberDevice);
            setApiSummary({ collected: null, pending: null });
            setSignedIn(true);
            setLoginPassword('');
          } catch (error) {
            setToast(error instanceof Error ? error.message : 'Unable to sign in.');
          }
        }}>
          <label>Email address<input type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="you@school.edu" autoComplete="username" required /></label>
          <label>Password<input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" required /></label>
          <label className="remember-option"><input type="checkbox" checked={rememberDevice} onChange={(event) => setRememberDevice(event.target.checked)} /> Remember this device</label>
          <button className="button button-primary login-submit" type="submit">Sign in <Icon name="arrow" /></button>
        </form>
        <small className="login-footnote">Sign in with your school account to access live data.</small>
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
          <button className="user-profile" onClick={() => { setAccessToken(''); setSignedIn(false); setData(loadData()); setApiSummary({ collected: null, pending: null }); }} aria-label="Sign out Olivia Martin"><div className="avatar avatar-user">OM</div><span><strong>Olivia Martin</strong><small>Sign out</small></span><Icon name="arrow" /></button>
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
              <div className="page-heading heading-with-action"><div><div className="eyebrow">FEES & BILLING</div><h1>Fee structures</h1><p>Set up fee components for each class and billing cycle.</p></div><button className="button button-primary" onClick={() => openStructureForm()}><Icon name="plus" /> Add fee structure</button></div>
              <div className="section-intro"><span className="section-intro-icon"><Icon name="wallet" /></span><span><strong>{data.structures.length} active structures</strong><small>Effective for the 2025–26 academic year</small></span><span className="year-pill">2025–26 <Icon name="chevron" /></span></div>
              <div className="structure-grid">{data.structures.map((structure) => <article className="panel structure-card" key={structure.id}><div className="structure-top"><div className="class-tag">CLASS {structure.className}</div><button className="icon-button" aria-label={`Edit fee structure for class ${structure.className}`} onClick={() => openStructureForm(structure)}><Icon name="more" /></button></div><h2>Class {structure.className} fees</h2><p>{structure.cycle} billing · Effective {new Date(`${structure.effectiveFrom}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p><div className="structure-components">{structure.components.map((component) => <div key={component.name}><span>{component.name}</span><strong>{money(component.amount)}</strong></div>)}</div><div className="structure-total"><span>Total per {structure.cycle.toLowerCase().replace(/ly$/, '')}</span><strong>{money(structure.components.reduce((sum, component) => sum + component.amount, 0))}</strong></div><button className="button button-secondary button-full" onClick={() => { setPage('Fee dues'); setClassFilter(structure.className); }}>View class dues <Icon name="arrow" /></button></article>)}<button className="add-structure-card" onClick={() => openStructureForm()}><span><Icon name="plus" /></span><strong>Create a fee structure</strong><small>Add billing components for another class</small></button></div>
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
        {step === 3 && (
          <div className="document-step">
            <div className="upload-drop">
              <span><Icon name="upload" /></span>
              <strong>Upload student documents</strong>
              <small>Birth certificate, transfer certificate, or student photo</small>
              <label className="button button-secondary upload-button">
                <Icon name="plus" /> Choose files
                <input type="file" accept="image/*,.pdf" multiple onChange={async (event) => {
                  const files = Array.from(event.target.files || []);
                  if (!files.length) return;
                  setPendingFiles((current) => [...current, ...files]);
                  try {
                    const previews = await Promise.all(files.map(async (file) => ({
                      name: file.name,
                      type: file.type,
                      preview: file.type.startsWith('image/') ? await compressImage(file) : '',
                    })));
                    setDocumentPreviews((current) => [...current, ...previews]);
                    setDraft((current: typeof draft) => ({
                      ...current,
                      documents: [...(current.documents || []), ...files.map((file) => file.name)],
                    }));
                  } catch (error) {
                    console.error('Unable to prepare selected documents.', error);
                    setToast('One or more files could not be previewed. Please try another file.');
                  }
                  event.target.value = '';
                }} />
              </label>
              <small>Images are compressed for a faster upload · PDF up to 5 MB</small>
            </div>
            {draft.documents?.length > 0 && <div className="uploaded-files">{draft.documents.map((name: string, index: number) => {
              const preview = documentPreviews.find((item) => item.name === name);
              return <div key={`${name}-${index}`}>{preview?.preview ? <img className="document-thumb" src={preview.preview} alt={`Compressed preview of ${name}`} /> : <Icon name="file" />}{name}<span>Ready</span></div>;
            })}</div>}
            <div className="consent-note"><span>i</span><p>Aadhaar is optional. Only upload identity documents with parent or guardian consent.</p></div>
          </div>
        )}
        {step === 4 && <div className="review-card"><div className="review-student"><span className="avatar avatar-new">{(draft.firstName.charAt(0) + draft.lastName.charAt(0)).toUpperCase() || 'ST'}</span><span><strong>{draft.firstName} {draft.lastName}</strong><small>Class {draft.className} · Section {draft.section}</small></span><span className={`badge badge-${(editingStudent?.status || 'Pending').toLowerCase()}`}><i className="badge-dot" />{editingStudent?.status || 'Pending'}</span></div><div><span>Date of birth</span><strong>{draft.dob || '—'}</strong></div><div><span>Parent / guardian</span><strong>{draft.parentName || '—'}</strong></div><div><span>Phone number</span><strong>{draft.parentPhone || '—'}</strong></div><div><span>Documents</span><strong>{draft.documents?.length || 0} uploaded</strong></div></div>}
        <div className="modal-footer"><button className="button button-secondary" onClick={() => step === 1 ? setModal(null) : setStep(step - 1)}>{step === 1 ? 'Cancel' : 'Back'}</button>{step < 4 ? <button className="button button-primary" onClick={() => { if (step === 1 && (!draft.firstName.trim() || !draft.lastName.trim() || !draft.dob)) { setToast('Please complete the required student details.'); return; } if (step === 2 && (!draft.parentName.trim() || !draft.parentPhone.trim())) { setToast('Please enter a parent name and phone number.'); return; } setStep(step + 1); }}>Continue <Icon name="arrow" /></button> : <button className="button button-primary" onClick={createStudent}><Icon name="check" /> {editingStudent ? 'Save changes' : 'Submit admission'}</button>}</div>
      </section></div>}

      {modal === 'structure' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setModal(null); setEditingStructure(null); } }}><form className="modal structure-modal" onSubmit={addStructure} role="dialog" aria-modal="true" aria-labelledby="structure-modal-title"><div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="structure-modal-title">{editingStructure ? 'Edit fee structure' : 'New fee structure'}</h2><p>Set the fee amounts for a class.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => { setModal(null); setEditingStructure(null); }}><Icon name="close" /></button></div><div className="form-grid"><label>Class<select value={newStructure.className} onChange={(event) => setNewStructure({ ...newStructure, className: event.target.value })}>{['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((className) => <option key={className}>{className}</option>)}</select></label><label>Billing cycle<select value={newStructure.cycle} onChange={(event) => setNewStructure({ ...newStructure, cycle: event.target.value })}><option>Monthly</option><option>Quarterly</option><option>Annual</option></select></label><label>Tuition fee <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.tuition} onChange={(event) => setNewStructure({ ...newStructure, tuition: event.target.value })} /></span></label><label>Transport <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.transport} onChange={(event) => setNewStructure({ ...newStructure, transport: event.target.value })} /></span></label><label>Activities <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.activities} onChange={(event) => setNewStructure({ ...newStructure, activities: event.target.value })} /></span></label><label>Effective from<input type="date" value={newStructure.effectiveFrom} onChange={(event) => setNewStructure({ ...newStructure, effectiveFrom: event.target.value })} /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => { setModal(null); setEditingStructure(null); }}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> {editingStructure ? 'Save changes' : 'Save structure'}</button></div></form></div>}

      {modal === 'payment' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal payment-modal" onSubmit={submitPayment} role="dialog" aria-modal="true" aria-labelledby="payment-modal-title"><div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="payment-modal-title">Record a payment</h2><p>Save a payment and generate a receipt for this student.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div>{selectedStudent && <div className="payment-student"><span className={`avatar avatar-${selectedStudent.id}`}>{selectedStudent.photo}</span><span><strong>{fullName(selectedStudent)}</strong><small>{selectedStudent.admissionNo} · Class {selectedStudent.className}</small></span><span className="payment-balance">{money(data.dues.find((due) => due.id === paymentForm.dueId) ? dueBalance(data.dues.find((due) => due.id === paymentForm.dueId) as FeeDue) : 0)}<small>remaining</small></span></div>}<div className="form-grid"><label className="field-full">Fee due<select value={paymentForm.dueId} onChange={(event) => { const due = data.dues.find((item) => item.id === event.target.value); setPaymentForm({ ...paymentForm, dueId: event.target.value, amount: due ? String(dueBalance(due)) : '' }); const student = due ? studentFor(due.studentId) : null; setSelectedStudent(student || null); }} required>{data.dues.filter((due) => dueBalance(due) > 0).map((due) => { const student = studentFor(due.studentId); return student ? <option key={due.id} value={due.id}>{fullName(student)} · {due.cycle} · Balance {money(dueBalance(due))}</option> : null; })}</select></label><label>Amount received <span className="input-prefix"><i>₹</i><input type="number" min="1" max={data.dues.find((due) => due.id === paymentForm.dueId) ? dueBalance(data.dues.find((due) => due.id === paymentForm.dueId) as FeeDue) : undefined} value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} required /></span><small className="field-note">Partial payments are accepted.</small></label><label>Payment date<input type="date" value={paymentForm.date} onChange={(event) => setPaymentForm({ ...paymentForm, date: event.target.value })} required /></label><label>Payment mode<select value={paymentForm.mode} onChange={(event) => setPaymentForm({ ...paymentForm, mode: event.target.value })}><option>Cash</option><option>UPI</option><option>Bank transfer</option></select></label><label>Reference number <span className="optional">(optional)</span><input value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} placeholder="Transaction ID" /></label><label className="field-full">Remarks <span className="optional">(optional)</span><input value={paymentForm.remarks} onChange={(event) => setPaymentForm({ ...paymentForm, remarks: event.target.value })} placeholder="Add a note about this payment" /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="receipt" /> Record & generate receipt</button></div></form></div>}

      {modal === 'receipt' && selectedReceipt && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title"><div className="receipt-toolbar"><span>Payment receipt</span><div><button className="button button-secondary" onClick={() => downloadPaymentReceipt(selectedReceipt)}><Icon name="download" /> Download PDF</button><button className="button button-secondary" onClick={() => window.print()}><Icon name="printer" /> Print</button><button className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div></div><div className="receipt-paper"><div className="receipt-school-mark"><div className="brand-mark">S<span>.</span></div><div><strong>GREENWOOD ACADEMY</strong><small>Hyderabad, Telangana</small></div></div><div className="receipt-title"><span>OFFICIAL PAYMENT RECEIPT</span><h2 id="receipt-title">{selectedReceipt.receiptNo}</h2><small>Paid on {new Date(`${selectedReceipt.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small></div><div className="receipt-student"><div><small>RECEIVED FROM</small><strong>{studentFor(selectedReceipt.studentId) ? fullName(studentFor(selectedReceipt.studentId) as Student) : 'Student'}</strong><span>{studentFor(selectedReceipt.studentId)?.admissionNo} · Class {studentFor(selectedReceipt.studentId)?.className}</span></div><div><small>PAYMENT METHOD</small><strong>{selectedReceipt.mode}</strong>{selectedReceipt.reference && <span>Ref: {selectedReceipt.reference}</span>}</div></div><div className="receipt-line"><span>Fee payment · {data.dues.find((due) => due.id === selectedReceipt.dueId)?.cycle}</span><strong>{money(selectedReceipt.amount)}</strong></div><div className="receipt-total"><span>Amount received</span><strong>{money(selectedReceipt.amount)}</strong></div><div className="receipt-words">Amount in words: <strong>{numberToWords(selectedReceipt.amount)} rupees only</strong></div><div className="receipt-bottom"><span>Thank you for your payment.</span><div><i />Authorized signature</div></div></div><div className="modal-footer"><button className="button button-secondary" onClick={() => setModal(null)}>Close</button><button className="button button-primary" onClick={() => window.print()}><Icon name="printer" /> Print receipt</button></div></section></div>}

      {modal === 'profile' && selectedStudent && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title"><div className="profile-cover"><button className="icon-button profile-close" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button><span className={`avatar profile-avatar avatar-${selectedStudent.id}`}>{selectedStudent.photo}</span></div><div className="profile-head"><div><h2 id="profile-title">{fullName(selectedStudent)}</h2><p>{selectedStudent.admissionNo} · Class {selectedStudent.className} - {selectedStudent.section}</p></div>{statusBadge(selectedStudent.status)}</div><div className="profile-tabs">{['Profile', 'Documents', 'Fees'].map((tab) => <button key={tab} className={profileTab === tab ? 'selected' : ''} onClick={() => setProfileTab(tab)}>{tab}{tab === 'Documents' && <span>{selectedStudent.documents.length}</span>}</button>)}</div><div className="profile-content">{profileTab === 'Profile' && <><div className="profile-section-title">Student information</div><div className="profile-detail-grid"><div><small>Date of birth</small><strong>{new Date(`${selectedStudent.dob}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong></div><div><small>Gender</small><strong>{selectedStudent.gender}</strong></div><div><small>Admission year</small><strong>{selectedStudent.admissionYear}</strong></div><div><small>Admission status</small><strong>{selectedStudent.status}</strong></div></div><div className="profile-section-title">Parent / guardian</div><div className="profile-detail-grid"><div><small>Full name</small><strong>{selectedStudent.parentName}</strong></div><div><small>Phone number</small><strong>{selectedStudent.parentPhone}</strong></div><div className="detail-wide"><small>Home address</small><strong>{selectedStudent.address || '—'}</strong></div></div></>}
          {profileTab === 'Documents' && <>
            <div className="profile-section-title">Uploaded documents</div>
            {selectedDocuments.length ? selectedDocuments.map((document, index) => {
              const documentId = asText(getValue(document, 'document_id', 'id'));
              const documentName = asText(getValue(document, 'file_name', 'doc_type', 'document_type', 'name'), `Document ${index + 1}`).replace(/_/g, ' ');
              return <div className="profile-document" key={documentId || `${documentName}-${index}`}>
                <span><Icon name="file" /></span>
                <div><strong>{documentName}</strong><small>Uploaded with admission application</small></div>
                <button className="row-action" disabled={!documentId} onClick={() => downloadStudentDocument(document)}>Download</button>
              </div>;
            }) : selectedStudent.documents.length ? selectedStudent.documents.map((document, index) => <div className="profile-document" key={`${document}-${index}`}><span><Icon name="file" /></span><div><strong>{document}</strong><small>Uploaded with admission application</small></div><span className="document-ready"><Icon name="check" /> Ready</span></div>) : <div className="empty-documents"><Icon name="upload" /><strong>No documents uploaded yet</strong><small>Documents added during admission will appear here.</small></div>}
          </>}
          {profileTab === 'Fees' && <><div className="fees-tab-top"><div><small>OUTSTANDING BALANCE</small><strong>{money(data.dues.filter((due) => due.studentId === selectedStudent.id).reduce((sum, due) => sum + dueBalance(due), 0))}</strong></div><button className="button button-primary" onClick={() => openPayment(selectedStudent)}><Icon name="plus" /> Record payment</button></div><div className="profile-section-title">Fee dues</div>{data.dues.filter((due) => due.studentId === selectedStudent.id).map((due) => <div className="profile-due-row" key={due.id}><span><strong>{due.cycle}</strong><small>Due {new Date(`${due.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></span><span><strong>{money(due.amount)}</strong><small>{money(dueBalance(due))} remaining</small></span><span className={`badge badge-${dueStatus(due).toLowerCase()}`}><i className="badge-dot" />{dueStatus(due)}</span></div>)}<div className="profile-section-title">Payment history</div>{data.payments.filter((payment) => payment.studentId === selectedStudent.id).map((payment) => <button className="profile-payment-row" key={payment.id} onClick={() => { setSelectedReceipt(payment); setModal('receipt'); }}><span className="payment-check"><Icon name="check" /></span><span><strong>{payment.receiptNo}</strong><small>{payment.mode} · {new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><strong>{money(payment.amount)}</strong><Icon name="chevron" /></button>)}</>}
        </div><div className="profile-footer"><button className="button button-secondary" onClick={() => openStudentEdit(selectedStudent)}>Edit details</button>{selectedStudent.status !== 'Approved' && selectedStudent.status !== 'Rejected' ? <><button className="button button-secondary" onClick={() => updateAdmissionStatus(selectedStudent, 'Rejected')}>Reject application</button><button className="button button-primary" onClick={() => updateAdmissionStatus(selectedStudent, selectedStudent.status === 'Pending' ? 'Verified' : 'Approved')}><Icon name="check" /> {selectedStudent.status === 'Pending' ? 'Mark as verified' : 'Approve admission'}</button></> : <button className="button button-primary" onClick={() => setModal(null)}>Close profile</button>}</div></section></div>}

      {toast && <div className="toast" role="status"><span className="toast-check"><Icon name="check" /></span>{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><Icon name="close" /></button></div>}
      <div className="online-indicator"><i /> Connected to SmartSchool API</div>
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
