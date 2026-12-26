import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, api, getAccessToken, setAccessToken } from './api';
import Icon from './components/Icon';
import PaymentReceipt from './components/PaymentReceipt';
import StatusBadge from './components/StatusBadge';
import ClassManagementPage from './pages/ClassManagementPage';
import DashboardPage from './pages/DashboardPage';
import FeeDuesPage from './pages/FeeDuesPage';
import FeeStructuresPage from './pages/FeeStructuresPage';
import StudentsPage from './pages/StudentsPage';
import TenantManagementPage from './pages/TenantManagementPage';
import SchoolProfilePage from './pages/SchoolProfilePage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import { dueStatus } from './utils/fees';
import { fullName, money } from './utils/display';
import {
  ApiRecord,
  ClassMaster,
  FeeDue,
  FeeStructure,
  LoginMode,
  Page,
  Payment,
  SchoolData,
  Status,
  Student,
  TenantForm,
  TenantPlan,
  TenantSummary,
  WorkspaceRole,
} from './types';
import './App.css';

const draftKey = 'smartschool-lite-student-draft';
const tenantNameKey = 'smartschool-lite-tenant-name';
const tenantAddressKey = 'smartschool-lite-tenant-address';
const userNameKey = 'smartschool-lite-user-name';
const tenantPageSize = 10;
type ToastType = 'success' | 'error';

const emptyTenantForm = (): TenantForm => ({
  name: '',
  email: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  country: '',
  zipCode: '',
  planId: '1',
  adminEmail: '',
  adminPassword: '',
});

type StudentDraft = {
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  className: string;
  section: string;
  parentName: string;
  parentPhone: string;
  address: string;
  documents?: string[];
};

function loadData(): SchoolData {
  return { classes: [], students: [], structures: [], dues: [], payments: [] };
}

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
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

function tenantAddressFromLogin(value: unknown): string {
  const response = asRecord(value);
  const tenant = asRecord(response.tenant);
  const addressValue = getValue(response, 'tenant_address', 'address');
  if (typeof addressValue === 'string' && addressValue.trim()) return addressValue.trim();
  const address = asRecord(addressValue);
  return [
    getValue(response, 'tenant_address_line1', 'address_line1', 'addressLine1')
      ?? getValue(tenant, 'tenant_address_line1', 'address_line1', 'addressLine1')
      ?? getValue(address, 'address_line1', 'addressLine1', 'line1'),
    getValue(response, 'tenant_address_line2', 'address_line2', 'addressLine2')
      ?? getValue(tenant, 'tenant_address_line2', 'address_line2', 'addressLine2')
      ?? getValue(address, 'address_line2', 'addressLine2', 'line2'),
    getValue(response, 'tenant_city', 'city') ?? getValue(tenant, 'city') ?? address.city,
    getValue(response, 'tenant_state', 'state') ?? getValue(tenant, 'state') ?? address.state,
    getValue(response, 'tenant_zip_code', 'zip_code', 'zipCode') ?? getValue(tenant, 'zip_code', 'zipCode') ?? getValue(address, 'zip_code', 'zipCode'),
    getValue(response, 'tenant_country', 'country') ?? getValue(tenant, 'country') ?? address.country,
  ].map((part) => asText(part).trim()).filter(Boolean).join(', ');
}

function asAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}.`));
    reader.readAsText(file);
  });
}

function recordsFrom(value: unknown, keys: string[] = []): ApiRecord[] {
  if (Array.isArray(value)) return value.map(asRecord);
  const record = asRecord(value);
  for (const key of [...keys, 'items', 'results', 'content', 'data']) {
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
  const status = asText(getValue(record, 'status', 'admission_status', 'admissionStatus', 'student_status', 'studentStatus'), 'pending')
    .trim()
    .toLowerCase();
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

function mapClassMaster(value: unknown): ClassMaster {
  const record = asRecord(value);
  return {
    id: asText(getValue(record, 'class_id', 'classId', 'id')),
    name: asText(getValue(record, 'class_name', 'className', 'name')),
  };
}

function mapStructure(value: unknown, classes: ClassMaster[] = [], students: Student[] = []): FeeStructure {
  const record = asRecord(value);
  const components = Array.isArray(record.components) ? record.components.map((item) => {
    const component = asRecord(item);
    return { name: asText(component.name), amount: asAmount(component.amount) };
  }) : [];
  const classRecord = asRecord(getValue(record, 'class_master', 'classMaster', 'class_details', 'class'));
  const classId = asText(getValue(record, 'class_id', 'classId', 'class_master_id', 'classMasterId')
    ?? getValue(classRecord, 'class_id', 'classId', 'id'));
  const className = asText(getValue(record, 'class_name', 'className'))
    || (typeof record.class === 'string' ? record.class : '')
    || asText(getValue(classRecord, 'class_name', 'className', 'name'))
    || classes.find((item) => item.id === classId)?.name
    || '';
  const billingCycle = asText(getValue(record, 'billing_cycle', 'cycle'), 'monthly').toLowerCase();
  const cycle = billingCycle === 'quarterly' ? 'Quarterly'
    : billingCycle === 'annual' ? 'Annual'
      : billingCycle === 'term' ? 'Term' : 'Monthly';
  const studentId = asText(getValue(record, 'student_id', 'studentId'));
  const student = students.find((item) => item.id === studentId);
  return {
    id: asText(getValue(record, 'structure_id', 'id')),
    classId,
    className,
    cycle,
    studentId: studentId || undefined,
    studentName: student ? fullName(student) : undefined,
    components,
    effectiveFrom: asText(getValue(record, 'effective_from', 'effectiveFrom')),
    effectiveTo: asText(getValue(record, 'effective_to', 'effectiveTo')),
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

function jwtClaims(token: string): ApiRecord {
  try {
    const payload = token.split('.')[1];
    if (!payload) return {};
    return asRecord(JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))));
  } catch {
    return {};
  }
}

function jwtTenantRole(token: string): WorkspaceRole {
  const rawRole = asText(getValue(jwtClaims(token), 'role', 'roles', 'authority', 'authorities'));
  return rawRole.toUpperCase().includes('CLERK') ? 'CLERK' : 'TENANT_ADMIN';
}

function jwtUserName(token: string): string {
  const claims = jwtClaims(token);
  const name = asText(getValue(claims, 'name', 'full_name', 'display_name', 'preferred_username', 'username')).trim();
  if (name) return name;
  const email = asText(claims.email, '').trim();
  return email || '';
}

function normalizeUserName(value: string): string {
  const identity = value.trim();
  const localPart = identity.includes('@') ? identity.split('@')[0] : identity;
  const name = localPart.replace(/[._-]+/g, ' ').trim();
  if (!name) return '';
  return name.split(/\s+/).map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}`).join(' ');
}

function roleDisplayName(role: WorkspaceRole): string {
  return role === 'PLATFORM_ADMIN' ? 'Platform admin' : role === 'CLERK' ? 'School staff' : 'School admin';
}

function userInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('');
}

async function loadSchoolData(includeClassMasters: boolean): Promise<SchoolData> {
  const studentRecords: ApiRecord[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const records = recordsFrom(await api.listStudents({ page, size: 100 }), ['students']);
    studentRecords.push(...records);
    if (records.length < 100) break;
  }
  const [classPayload, structurePayload, duePayload] = await Promise.all([
    includeClassMasters ? api.listClasses() : Promise.resolve(undefined),
    api.listFeeStructures(),
    api.listFeeDues(),
  ]);
  const students = studentRecords.map(mapStudent);
  const structureRecords = recordsFrom(structurePayload, ['structures']);
  const classNames = includeClassMasters
    ? recordsFrom(classPayload, ['classes']).map(mapClassMaster)
    : Array.from(new Set([
      ...students.map((student) => student.className),
      ...structureRecords.map((record) => mapStructure(record).className),
    ].filter(Boolean))).map((name) => ({ id: '', name }));
  const classes = classNames;
  const dues = recordsFrom(duePayload, ['dues']).map(mapDue);
  const paymentPayloads = await Promise.all(dues.map((due) => api.listDuePayments(due.id)));
  const payments = paymentPayloads.flatMap((payload) => recordsFrom(payload, ['payments'])).map(mapPayment);
  const paymentTotals = payments.reduce<Record<string, number>>((totals, payment) => {
    totals[payment.dueId] = (totals[payment.dueId] || 0) + payment.amount;
    return totals;
  }, {});
  return {
    classes,
    students,
    structures: structureRecords.map((record) => mapStructure(record, classes, students)),
    dues: dues.map((due) => ({ ...due, paid: Math.max(due.paid, paymentTotals[due.id] || 0) })),
    payments,
  };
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
  const [modal, setModal] = useState<'student' | 'structure' | 'payment' | 'profile' | 'receipt' | 'tenant' | 'tenant-admin' | 'password' | 'bulk' | 'generate-dues' | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedDocuments, setSelectedDocuments] = useState<ApiRecord[]>([]);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [profileTab, setProfileTab] = useState('Profile');
  const [step, setStep] = useState(1);
  const [documentPreviews, setDocumentPreviews] = useState<{ name: string; preview: string; type: string }[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [draft, setDraft] = useState<StudentDraft>(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      return saved
        ? { firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '', ...JSON.parse(saved) as Partial<StudentDraft> }
        : { firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '' };
    } catch (error) {
      console.error('Unable to load saved admission draft.', error);
      return { firstName: '', lastName: '', dob: '', gender: 'Female', className: '1', section: 'A', parentName: '', parentPhone: '', address: '' };
    }
  });
  const [newStructure, setNewStructure] = useState({ classId: '', studentId: '', cycle: 'Monthly', effectiveFrom: today(), tuition: '3500', transport: '0', activities: '0' });
  const [editingStructure, setEditingStructure] = useState<FeeStructure | null>(null);
  const [classFormName, setClassFormName] = useState('');
  const [editingClass, setEditingClass] = useState<ClassMaster | null>(null);
  const [classSaving, setClassSaving] = useState(false);
  const [classDeleting, setClassDeleting] = useState(false);
  const [classDeleteTarget, setClassDeleteTarget] = useState<ClassMaster | null>(null);
  const [paymentForm, setPaymentForm] = useState({ dueId: '', amount: '', date: today(), mode: 'Cash', reference: '', remarks: '' });
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [generationForm, setGenerationForm] = useState({ cycle: 'Monthly' as 'Monthly' | 'Term', dueDate: today(), cycleLabel: '' });
  const [schoolLogoUrl, setSchoolLogoUrl] = useState('');
  const [schoolSignatureUrl, setSchoolSignatureUrl] = useState('');
  const schoolAssetObjectUrls = useRef({ logo: '', signature: '' });
  const [toast, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<ToastType>('error');
  const [mobileNav, setMobileNav] = useState(false);
  const [signedIn, setSignedIn] = useState(Boolean(getAccessToken()));
  const [loginMode, setLoginMode] = useState<LoginMode>('tenant');
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole>(() =>
    (localStorage.getItem('smartschool-lite-role') as WorkspaceRole) || 'TENANT_ADMIN',
  );
  const [userName, setUserName] = useState(() => {
    const savedName = sessionStorage.getItem(userNameKey) || localStorage.getItem(userNameKey) || jwtUserName(getAccessToken());
    return normalizeUserName(savedName);
  });
  const [tenantUniqueId, setTenantUniqueId] = useState(() => localStorage.getItem('smartschool-lite-tenant') || 'TNT-1');
  const [tenantName, setTenantName] = useState(() => sessionStorage.getItem(tenantNameKey) || localStorage.getItem(tenantNameKey) || '');
  const [tenantAddress, setTenantAddress] = useState(() => sessionStorage.getItem(tenantAddressKey) || localStorage.getItem(tenantAddressKey) || '');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [tenantForm, setTenantForm] = useState<TenantForm>(emptyTenantForm);
  const [tenantAdminForm, setTenantAdminForm] = useState({ email: '', password: '' });
  const [tenantRecords, setTenantRecords] = useState<ApiRecord[]>([]);
  const [tenantPlans, setTenantPlans] = useState<TenantPlan[]>([]);
  const [tenantPlansLoading, setTenantPlansLoading] = useState(false);
  const [tenantsLoading, setTenantsLoading] = useState(false);
  const [tenantListVersion, setTenantListVersion] = useState(0);
  const [tenantPage, setTenantPage] = useState(0);
  const [editingTenantId, setEditingTenantId] = useState('');
  const [tenantFormLoading, setTenantFormLoading] = useState(false);
  const [tenantSaving, setTenantSaving] = useState(false);
  const [tenantDeleting, setTenantDeleting] = useState(false);
  const [tenantDeleteTarget, setTenantDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const selectedStudentId = selectedStudent?.id;
  const receiptDue = selectedReceipt ? data.dues.find((due) => due.id === selectedReceipt.dueId) : undefined;
  const receiptStructure = receiptDue ? data.structures.find((structure) => structure.id === receiptDue.structureId) : undefined;
  const receiptStudent = selectedReceipt ? data.students.find((student) => student.id === selectedReceipt.studentId) : undefined;
  const profileName = userName || roleDisplayName(workspaceRole);
  const profileInitials = userInitials(profileName);
  const paymentDue = data.dues.find((due) => due.id === paymentForm.dueId);
  const paymentAmountLimit = paymentDue
    ? Math.max(0, paymentDue.amount - data.payments.filter((payment) => payment.dueId === paymentDue.id
      && payment.id !== editingPayment?.id).reduce((sum, payment) => sum + payment.amount, 0))
    : 0;
  const setToast = useCallback((message: string, type: ToastType = 'error') => {
    setToastMessage(message);
    setToastType(type);
  }, []);
  const notifyPage = useCallback((message: string, success = false) => {
    setToast(message, success ? 'success' : 'error');
  }, [setToast]);
  const updateSchoolIdentity = useCallback((name: string, address: string) => {
    const storage = localStorage.getItem(tenantNameKey) !== null ? localStorage : sessionStorage;
    setTenantName((current) => {
      const updated = name || current;
      storage.setItem(tenantNameKey, updated);
      return updated;
    });
    setTenantAddress((current) => {
      const updated = address || current;
      storage.setItem(tenantAddressKey, updated);
      return updated;
    });
  }, []);
  const updateSchoolBrand = useCallback((asset: 'logo' | 'signature', url: string) => {
    const previousUrl = schoolAssetObjectUrls.current[asset];
    if (previousUrl && previousUrl !== url) URL.revokeObjectURL(previousUrl);
    schoolAssetObjectUrls.current[asset] = url;
    if (asset === 'logo') setSchoolLogoUrl(url);
    else setSchoolSignatureUrl(url);
  }, []);
  const refreshSchoolBrand = useCallback(async (asset: 'logo' | 'signature') => {
    const content = await api.getSchoolAssetContent(asset);
    if (!content || content.size === 0) throw new Error(`The API returned no ${asset} image content.`);
    const url = URL.createObjectURL(content);
    updateSchoolBrand(asset, url);
    return url;
  }, [updateSchoolBrand]);

  useEffect(() => {
    if (signedIn) return;
    setClassFormName('');
    setEditingClass(null);
    setClassDeleteTarget(null);
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    if (workspaceRole === 'PLATFORM_ADMIN' && page !== 'Tenants') setPage('Tenants');
    if (workspaceRole !== 'PLATFORM_ADMIN' && page === 'Tenants') setPage('Dashboard');
  }, [signedIn, workspaceRole, page]);

  useEffect(() => {
    if (!signedIn) {
      setDataLoading(false);
      setTenantName('');
      setTenantAddress('');
      sessionStorage.removeItem(tenantNameKey);
      localStorage.removeItem(tenantNameKey);
      sessionStorage.removeItem(tenantAddressKey);
      localStorage.removeItem(tenantAddressKey);
      return;
    }
    if (workspaceRole === 'PLATFORM_ADMIN') {
      setDataLoading(false);
      return;
    }
    let active = true;
    setDataLoading(true);
    loadSchoolData(workspaceRole === 'TENANT_ADMIN').then((schoolData) => {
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
  }, [signedIn, workspaceRole, setToast]);
  useEffect(() => {
    if (!signedIn || workspaceRole === 'PLATFORM_ADMIN') return;
    let active = true;
    api.getSchoolProfile().then((value) => {
      if (!active) return;
      const profile = recordFrom(value, 'school', 'profile');
      updateSchoolIdentity(
        asText(getValue(profile, 'tenant_name', 'name')),
        tenantAddressFromLogin(profile),
      );
    }).catch((error: unknown) => {
      if (!active) return;
      setToast(error instanceof Error ? error.message : 'Unable to load the school profile.');
      if (error instanceof ApiError && error.status === 401) {
        setAccessToken('');
        setSignedIn(false);
      }
    });
    return () => { active = false; };
  }, [signedIn, workspaceRole, setToast, updateSchoolIdentity]);
  useEffect(() => {
    if (!signedIn || workspaceRole === 'PLATFORM_ADMIN') {
      updateSchoolBrand('logo', '');
      updateSchoolBrand('signature', '');
      return;
    }
    let active = true;
    const assetUrls = schoolAssetObjectUrls.current;
    const loadAsset = async (asset: 'logo' | 'signature') => {
      try {
        const content = await api.getSchoolAssetContent(asset);
        if (!active) return;
        if (!content || content.size === 0) {
          updateSchoolBrand(asset, '');
          return;
        }
        updateSchoolBrand(asset, URL.createObjectURL(content));
      } catch (error) {
        if (!active) return;
        updateSchoolBrand(asset, '');
        if (!(error instanceof ApiError && error.status === 404)) {
          setToast(error instanceof Error ? error.message : `Unable to load the school ${asset}.`);
        }
      }
    };
    void Promise.all([loadAsset('logo'), loadAsset('signature')]);
    return () => {
      active = false;
      (['logo', 'signature'] as const).forEach((asset) => {
        const url = assetUrls[asset];
        if (url) URL.revokeObjectURL(url);
        assetUrls[asset] = '';
      });
    };
  }, [signedIn, workspaceRole, setToast, updateSchoolBrand]);
  useEffect(() => {
    if (!signedIn || workspaceRole !== 'PLATFORM_ADMIN' || page !== 'Tenants') return;
    let active = true;
    setTenantsLoading(true);
    api.listTenants({ page: tenantPage, size: tenantPageSize }).then((payload) => {
      if (active) setTenantRecords(recordsFrom(payload, ['tenants']));
    }).catch((error: unknown) => {
      if (!active) return;
      setToast(error instanceof Error ? error.message : 'Unable to load tenants.');
      if (error instanceof ApiError && error.status === 401) {
        setAccessToken('');
        setSignedIn(false);
      }
    }).finally(() => {
      if (active) setTenantsLoading(false);
    });
    return () => { active = false; };
  }, [page, signedIn, tenantListVersion, tenantPage, workspaceRole, setToast]);
  useEffect(() => {
    if (!signedIn || workspaceRole !== 'PLATFORM_ADMIN' || page !== 'Tenants') return;
    let active = true;
    setTenantPlansLoading(true);
    api.listTenantPlans().then((payload) => {
      if (!active) return;
      const plans = recordsFrom(payload).flatMap((record) => {
        const id = Number(getValue(record, 'id', 'plan_id'));
        const name = asText(getValue(record, 'plan_name', 'name'));
        return Number.isInteger(id) && id > 0 && name ? [{ id, name }] : [];
      });
      setTenantPlans(plans);
      if (plans.length === 0) setToast('No tenant plans are available.');
    }).catch((error: unknown) => {
      if (!active) return;
      setToast(error instanceof Error ? error.message : 'Unable to load tenant plans.');
      if (error instanceof ApiError && error.status === 401) {
        setAccessToken('');
        setSignedIn(false);
      }
    }).finally(() => {
      if (active) setTenantPlansLoading(false);
    });
    return () => { active = false; };
  }, [page, signedIn, workspaceRole, setToast]);
  useEffect(() => {
    if (editingTenantId || !tenantPlans.length
      || tenantPlans.some((plan) => String(plan.id) === tenantForm.planId)) return;
    setTenantForm((current) => ({ ...current, planId: String(tenantPlans[0].id) }));
  }, [editingTenantId, tenantForm.planId, tenantPlans]);
  useEffect(() => {
    if (!signedIn || workspaceRole === 'PLATFORM_ADMIN' || page !== 'Students') {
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
  }, [page, search, classFilter, statusFilter, signedIn, workspaceRole, setToast]);
  useEffect(() => {
    if (modal !== 'student' || editingStudent || !data.classes.length
      || data.classes.some((classMaster) => classMaster.name === draft.className)) return;
    setDraft((current: typeof draft) => ({ ...current, className: data.classes[0].name }));
  }, [modal, editingStudent, data.classes, draft.className]);
  useEffect(() => {
    if (!signedIn || workspaceRole === 'PLATFORM_ADMIN' || modal !== 'profile' || !selectedStudentId) return;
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
  }, [signedIn, modal, selectedStudentId, workspaceRole, setToast]);
  useEffect(() => {
    if (!signedIn || workspaceRole === 'PLATFORM_ADMIN') return;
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
  }, [signedIn, workspaceRole, setToast]);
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
  }, [toast, setToast]);

  const students = data.students;
  const filteredStudents = useMemo(() => (directoryStudents || students).filter((student) => {
    const matchesSearch = `${fullName(student)} ${student.admissionNo} ${student.parentName}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (classFilter === 'All classes' || student.className === classFilter) && (statusFilter === 'All statuses' || student.status === statusFilter);
  }), [students, directoryStudents, search, classFilter, statusFilter]);
  const tenantSummaries: TenantSummary[] = tenantRecords.map((tenant) => {
    const id = asText(getValue(tenant, 'unique_tenant_id', 'tenant_unique_id', 'tenant_id', 'id'));
    const plan = asRecord(tenant.plan);
    return {
      id,
      name: asText(getValue(tenant, 'name', 'tenant_name'), id || 'Tenant'),
      email: asText(tenant.email),
      planName: asText(getValue(plan, 'plan_name', 'planName')),
    };
  });
  const studentFor = (id: string) => students.find((student) => student.id === id);
  const dueBalance = (due: FeeDue) => Math.max(0, due.amount - due.paid);
  const totalCollected = apiSummary.collected ?? data.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const totalPending = apiSummary.pending ?? data.dues.reduce((sum, due) => sum + dueBalance(due), 0);
  const outstandingDues = data.dues.filter((due) => dueBalance(due) > 0);
  const draftDocuments = draft.documents || [];
  const selectedClass = data.classes.find((classMaster) => classMaster.name === draft.className);
  const selectedClassStructures = data.structures.filter((structure) =>
    (selectedClass?.id && structure.classId
      ? structure.classId === selectedClass.id
      : structure.className === draft.className)
    && structure.effectiveFrom <= today()
    && (!structure.effectiveTo || structure.effectiveTo >= today()));
  const openNewStudent = () => {
    setStep(1);
    setDocumentPreviews([]);
    setPendingFiles([]);
    setEditingStudent(null);
    setSelectedStudent(null);
    setDraft((current: StudentDraft) => ({
      ...current,
      className: data.classes.some((classMaster) => classMaster.name === current.className)
        ? current.className
        : data.classes[0]?.name || '',
    }));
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
    if (!structure?.studentId && !data.classes.some((classMaster) => classMaster.id)) {
      setToast('Create a class master before setting up its fee structure.');
      return;
    }
    setEditingStructure(structure || null);
    setNewStructure({
      classId: structure?.classId || data.classes.find((classMaster) => classMaster.name === structure?.className)?.id || data.classes[0]?.id || '',
      studentId: structure?.studentId || '',
      cycle: structure?.cycle || 'Monthly',
      effectiveFrom: structure?.effectiveFrom || today(),
      tuition: String(structure ? structure.components.find((item) => item.name.toLowerCase().includes('tuition'))?.amount || 0 : 3500),
      transport: String(structure?.components.find((item) => item.name.toLowerCase().includes('transport'))?.amount || 0),
      activities: String(structure?.components.find((item) => item.name.toLowerCase().includes('activit'))?.amount || 0),
    });
    setModal('structure');
  };
  const openStudentFeeForm = (student: Student) => {
    setEditingStructure(null);
    setNewStructure({
      classId: '',
      studentId: student.id,
      cycle: 'Term',
      effectiveFrom: today(),
      tuition: '0',
      transport: '0',
      activities: '0',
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
    setEditingPayment(null);
    setModal('payment');
  };
  const openPaymentEdit = (payment: Payment) => {
    setEditingPayment(payment);
    setPaymentForm({
      dueId: payment.dueId,
      amount: String(payment.amount),
      date: payment.date,
      mode: payment.mode || 'Cash',
      reference: payment.reference,
      remarks: payment.remarks,
    });
    setSelectedStudent(studentFor(payment.studentId) || null);
    setModal('payment');
  };
  const createTenant = async (event: FormEvent) => {
    event.preventDefault();
    if (!tenantForm.name.trim() || !tenantForm.email.trim()
      || !tenantPlans.some((plan) => String(plan.id) === tenantForm.planId)) {
      setToast('Enter the tenant name, email and select a valid plan.');
      return;
    }
    if (!editingTenantId && (!tenantForm.adminEmail.trim() || tenantForm.adminPassword.length < 12)) {
      setToast('Enter the first administrator email and a password of at least 12 characters.');
      return;
    }
    const tenantDetails = {
      name: tenantForm.name.trim(),
      email: tenantForm.email.trim(),
      phone: tenantForm.phone.trim() || undefined,
      address_line1: tenantForm.addressLine1.trim() || undefined,
      address_line2: tenantForm.addressLine2.trim() || undefined,
      city: tenantForm.city.trim() || undefined,
      state: tenantForm.state.trim() || undefined,
      country: tenantForm.country.trim() || undefined,
      zip_code: tenantForm.zipCode.trim() || undefined,
    };
    try {
      setTenantSaving(true);
      if (editingTenantId) {
        await api.updateTenant(editingTenantId, {
          ...tenantDetails,
          plan_id: Number(tenantForm.planId),
        });
        setToast(`Tenant updated: ${tenantForm.name.trim()}`, 'success');
      } else {
        const result = asRecord(await api.createTenant({
          ...tenantDetails,
          plan: { id: Number(tenantForm.planId) },
          admin_email: tenantForm.adminEmail.trim(),
          admin_password: tenantForm.adminPassword,
        }));
        const uniqueId = asText(getValue(result, 'unique_tenant_id', 'tenant_unique_id'));
        if (uniqueId) {
          setTenantUniqueId(uniqueId);
          localStorage.setItem('smartschool-lite-tenant', uniqueId);
        }
        setToast('Tenant created successfully.', 'success');
      }
      setTenantListVersion((version) => version + 1);
      setTenantForm(emptyTenantForm());
      setEditingTenantId('');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to save tenant.');
    } finally {
      setTenantSaving(false);
    }
  };
  const editTenant = async (tenantUniqueId: string) => {
    setEditingTenantId(tenantUniqueId);
    setTenantForm(emptyTenantForm());
    setTenantFormLoading(true);
    try {
      const tenant = recordFrom(await api.getTenant(tenantUniqueId), 'tenant');
      const plan = asRecord(tenant.plan);
      setTenantForm({
        ...emptyTenantForm(),
        name: asText(tenant.name),
        email: asText(tenant.email),
        phone: asText(tenant.phone),
        addressLine1: asText(getValue(tenant, 'address_line1', 'addressLine1')),
        addressLine2: asText(getValue(tenant, 'address_line2', 'addressLine2')),
        city: asText(tenant.city),
        state: asText(tenant.state),
        country: asText(tenant.country),
        zipCode: asText(getValue(tenant, 'zip_code', 'zipCode')),
        planId: asText(getValue(plan, 'id', 'plan_id'), '1'),
      });
    } catch (error) {
      setEditingTenantId('');
      setToast(error instanceof Error ? error.message : 'Unable to load tenant details.');
    } finally {
      setTenantFormLoading(false);
    }
  };
  const deleteTenant = async () => {
    if (!tenantDeleteTarget) return;
    const deletedName = tenantDeleteTarget.name;
    try {
      setTenantDeleting(true);
      await api.deleteTenant(tenantDeleteTarget.id);
      setTenantDeleteTarget(null);
      if (tenantPage > 0 && tenantRecords.length === 1) {
        setTenantPage((currentPage) => currentPage - 1);
      } else {
        setTenantListVersion((version) => version + 1);
      }
      setToast(`Tenant deleted: ${deletedName}`, 'success');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to delete tenant.');
    } finally {
      setTenantDeleting(false);
    }
  };
  const editClass = async (classMaster: ClassMaster) => {
    try {
      const response = await api.getClass(classMaster.id);
      const record = recordFrom(response, 'class');
      const selectedClass = mapClassMaster({ ...classMaster, ...record });
      setEditingClass(selectedClass);
      setClassFormName(selectedClass.name);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to load class details.');
    }
  };
  const saveClass = async (event: FormEvent) => {
    event.preventDefault();
    const name = classFormName.trim();
    if (!name) {
      setToast('Enter a class name.');
      return;
    }
    if (data.classes.some((classMaster) => classMaster.id !== editingClass?.id
      && classMaster.name.trim().toLowerCase() === name.toLowerCase())) {
      setToast('A class with this name already exists.');
      return;
    }
    try {
      setClassSaving(true);
      const response = editingClass
        ? await api.updateClass(editingClass.id, name)
        : await api.createClass(name);
      const record = recordFrom(response, 'class');
      const saved = mapClassMaster({
        ...record,
        class_id: getValue(record, 'class_id', 'classId', 'id') ?? editingClass?.id,
        class_name: getValue(record, 'class_name', 'className', 'name') ?? name,
      });
      if (!saved.id) throw new Error('The API saved no class identifier in its response.');
      setData((current) => ({
        ...current,
        classes: editingClass
          ? current.classes.map((item) => item.id === saved.id ? saved : item)
          : [...current.classes, saved],
      }));
      setEditingClass(null);
      setClassFormName('');
      setToast(editingClass ? `Class updated: ${saved.name}` : `Class created: ${saved.name}`, 'success');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to save the class.');
    } finally {
      setClassSaving(false);
    }
  };
  const deleteClass = async () => {
    if (!classDeleteTarget) return;
    try {
      setClassDeleting(true);
      await api.deleteClass(classDeleteTarget.id);
      setData((current) => ({
        ...current,
        classes: current.classes.filter((item) => item.id !== classDeleteTarget.id),
      }));
      if (editingClass?.id === classDeleteTarget.id) {
        setEditingClass(null);
        setClassFormName('');
      }
      setClassDeleteTarget(null);
      setToast(`Class deleted: ${classDeleteTarget.name}`, 'success');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to delete the class.');
    } finally {
      setClassDeleting(false);
    }
  };
  const createTenantAdmin = async (event: FormEvent) => {
    event.preventDefault();
    if (!tenantAdminForm.email.trim() || !tenantAdminForm.password) {
      setToast('Enter the tenant administrator email and password.');
      return;
    }
    try {
      await api.createTenantAdmin(tenantAdminForm.email.trim(), tenantAdminForm.password);
      setTenantAdminForm({ email: '', password: '' });
      setModal(null);
      setToast('Tenant administrator created successfully.', 'success');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to create tenant administrator.');
    }
  };
  const createStudent = async () => {
    if (!data.classes.some((classMaster) => classMaster.name === draft.className)) {
      setToast('Select a class from the class masters before saving this student.');
      return;
    }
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
    setDraft({ firstName: '', lastName: '', dob: '', gender: 'Female', className: data.classes[0]?.name || '', section: 'A', parentName: '', parentPhone: '', address: '' });
    setDocumentPreviews([]);
    setPendingFiles([]);
    localStorage.removeItem(draftKey);
    setModal(null);
    setEditingStudent(null);
    setToast(uploadError
      ? `Student record saved, but a document could not be uploaded: ${uploadError}`
      : editingStudent ? 'Student details updated.' : `Admission created: ${student.admissionNo}`,
    uploadError ? 'error' : 'success');
  };
  const addStructure = async (event: FormEvent) => {
    event.preventDefault();
    const classMaster = data.classes.find((item) => item.id === newStructure.classId);
    const feeStudent = data.students.find((student) => student.id === newStructure.studentId);
    if (!classMaster && !feeStudent) {
      setToast('Select a class master or student for this fee structure.');
      return;
    }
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
      ...(feeStudent ? { student_id: feeStudent.id } : { class_id: classMaster?.id }),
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
    const structure = mapStructure({
      ...payload,
      ...(editingStructure || {}),
      ...recordFrom(response, 'structure'),
      class_name: classMaster?.name || '',
    }, data.classes, data.students);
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
    const targetName = feeStudent ? fullName(feeStudent) : `Class ${classMaster?.name}`;
    setToast(editingStructure ? `${targetName} fee structure updated.` : `${targetName} fee structure added.`, 'success');
  };
  const generateDues = async (billingCycle: 'Monthly' | 'Term', selectedDueDate: string, selectedCycleLabel: string) => {
    const cycleLabel = billingCycle === 'Monthly'
      ? `${new Date(`${selectedDueDate}T00:00:00`).toLocaleString('en-IN', { month: 'short' })}-${selectedDueDate.slice(0, 4)}`
      : selectedCycleLabel.trim();
    if (!selectedDueDate || !cycleLabel) {
      setToast('Enter a due date and billing cycle label.');
      return;
    }
    const eligible = students.filter((student) => student.status === 'Approved'
      && !data.dues.some((due) => due.studentId === student.id && due.cycle === cycleLabel));
    if (!eligible.length) {
      setToast(`All approved students already have dues for ${cycleLabel}.`);
      return;
    }
    const pending = eligible.map((student) => {
      const classMaster = data.classes.find((item) => item.name === student.className);
      const active = (item: FeeStructure) => item.cycle === billingCycle
        && item.effectiveFrom <= selectedDueDate
        && (!item.effectiveTo || item.effectiveTo >= selectedDueDate);
      const structure = data.structures.find((item) => item.studentId === student.id && active(item))
        || data.structures.find((item) =>
        (item.classId && classMaster?.id ? item.classId === classMaster.id : item.className === student.className)
        && !item.studentId && active(item));
      return structure ? { student, structure } : null;
    }).filter((item): item is { student: Student; structure: FeeStructure } => item !== null);
    if (!pending.length) {
      setToast(`No ${billingCycle.toLowerCase()} fee structures match approved students. Add a class or student-specific fee structure first.`);
      return;
    }
    const added: FeeDue[] = [];
    let failure = '';
    for (const { student, structure } of pending) {
      try {
        const response = await api.generateFeeDue({
          student_id: student.id,
          billing_cycle: billingCycle.toLowerCase(),
          due_date: selectedDueDate,
          cycle_label: cycleLabel,
        });
        const due = mapDue({
          student_id: student.id,
          structure_id: structure.id,
          billing_cycle: billingCycle.toLowerCase(),
          due_date: selectedDueDate,
          cycle_label: cycleLabel,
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
      : `${added.length} ${added.length === 1 ? 'due' : 'dues'} generated for ${cycleLabel}.`,
    failure ? 'error' : 'success');
    setModal(null);
  };
  const submitPayment = async (event: FormEvent) => {
    event.preventDefault();
    const due = data.dues.find((item) => item.id === paymentForm.dueId);
    const amount = Number(paymentForm.amount);
    const paidByOthers = editingPayment
      ? data.payments.filter((payment) => payment.dueId === editingPayment.dueId && payment.id !== editingPayment.id)
        .reduce((sum, payment) => sum + payment.amount, 0)
      : due?.paid || 0;
    const maxAmount = due ? Math.max(0, due.amount - paidByOthers) : 0;
    if (!due || amount <= 0 || amount > maxAmount) {
      setToast(`Enter an amount greater than zero and no more than the remaining due (${money(maxAmount)}).`);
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
      response = editingPayment
        ? await api.updatePayment(editingPayment.id, payload)
        : await api.createPayment(payload);
    } catch (error) {
      setToast(error instanceof Error ? error.message : editingPayment ? 'Unable to adjust the receipt.' : 'Unable to record the payment.');
      return;
    }
    const payment = mapPayment({
      ...(editingPayment || {}),
      ...payload,
      ...recordFrom(response, 'payment'),
      payment_id: getValue(recordFrom(response, 'payment'), 'payment_id', 'id') ?? editingPayment?.id,
      receipt_no: getValue(recordFrom(response, 'payment'), 'receipt_no', 'receiptNo') ?? editingPayment?.receiptNo,
    });
    if (!payment.id || !payment.receiptNo) {
      setToast('Payment response is missing its payment or receipt number.');
      return;
    }
    const updatedPayments = editingPayment
      ? data.payments.map((item) => item.id === payment.id ? payment : item)
      : [payment, ...data.payments];
    const duePaidTotal = updatedPayments.filter((item) => item.dueId === due.id).reduce((sum, item) => sum + item.amount, 0);
    setData((current) => ({
      ...current,
      dues: current.dues.map((item) => item.id === due.id ? { ...item, paid: duePaidTotal } : item),
      payments: editingPayment
        ? current.payments.map((item) => item.id === payment.id ? payment : item)
        : [payment, ...current.payments],
    }));
    setApiSummary((current) => ({
      collected: current.collected === null ? null : current.collected + amount - (editingPayment?.amount || 0),
      pending: current.pending === null ? null : Math.max(0, current.pending - amount + (editingPayment?.amount || 0)),
    }));
    setSelectedReceipt(payment);
    setModal('receipt');
    setEditingPayment(null);
    setToast(editingPayment ? 'Receipt amount adjusted. Outstanding balance updated.' : 'Payment recorded. Receipt is ready to print.', 'success');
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
    setToast(`Admission ${status.toLowerCase()}.`, 'success');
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
    setToast('Student list exported.', 'success');
  };
  const downloadStudentTemplate = () => {
    const headers = ['first_name', 'last_name', 'dob', 'gender', 'class_name', 'parent_name', 'parent_phone', 'admission_year', 'section', 'address', 'parent_whatsapp_opt_in'];
    const sample = ['Aarav', 'Sharma', '2018-04-02', 'male', '1', 'Parent Name', '9876543210', new Date().getFullYear(), 'A', 'School address', 'false'];
    const csv = [headers, sample].map((row) => row.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'smartschool-student-onboarding-template.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const bulkOnboardStudents = async () => {
    if (!bulkFile) {
      setToast('Choose a CSV file to upload.');
      return;
    }
    if (!bulkFile.name.toLowerCase().endsWith('.csv')) {
      setToast('Bulk onboarding accepts CSV files only.');
      return;
    }
    try {
      const contents = await readTextFile(bulkFile);
      const lines = contents.trim().split(/\r?\n/);
      const headers = (lines[0] || '').replace(/^\uFEFF/, '').split(',').map((header) => header.trim().replace(/^"|"$/g, '').toLowerCase());
      const required = ['first_name', 'last_name', 'dob', 'gender', 'class_name', 'parent_name', 'parent_phone', 'admission_year'];
      const missing = required.filter((header) => !headers.includes(header));
      if (missing.length) {
        setToast(`CSV is missing required columns: ${missing.join(', ')}.`);
        return;
      }
      if (lines.length < 2 || !lines.slice(1).some((line) => line.trim())) {
        setToast('Add at least one student row to the CSV.');
        return;
      }
      if (lines.length - 1 > 500) {
        setToast('The CSV can contain at most 500 student rows.');
        return;
      }
      setBulkUploading(true);
      const response = await api.bulkOnboardStudents(bulkFile);
      const created = recordsFrom(response, ['students']).map(mapStudent);
      if (!created.length || created.some((student) => !student.id)) {
        const refreshed = await loadSchoolData(workspaceRole === 'TENANT_ADMIN');
        setData(refreshed);
        setDirectoryStudents(null);
      } else {
        setData((current) => ({ ...current, students: [...created, ...current.students] }));
        setDirectoryStudents((current) => current ? [...created, ...current] : null);
      }
      setBulkFile(null);
      setModal(null);
      setToast(`Bulk onboarding completed for ${created.length || lines.length - 1} student${(created.length || lines.length - 1) === 1 ? '' : 's'}.`, 'success');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to bulk onboard students.');
    } finally {
      setBulkUploading(false);
    }
  };
  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!passwordForm.current || passwordForm.next.length < 12) {
      setToast('Enter your current password and a new password of at least 12 characters.');
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setToast('The new password and confirmation do not match.');
      return;
    }
    try {
      await api.changePassword(passwordForm.current, passwordForm.next, workspaceRole === 'PLATFORM_ADMIN');
      setPasswordForm({ current: '', next: '', confirm: '' });
      setModal(null);
      setToast('Password changed successfully.', 'success');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Unable to change the password.');
    }
  };

  if (signedIn && dataLoading) {
    return <main className="login-screen"><section className="login-card"><h1>Loading school workspace…</h1><p>Connecting to the SmartSchool API.</p></section></main>;
  }

  if (!signedIn) {
    return <main className="login-screen">
      <div className="login-brand"><div className="brand-mark">S<span>.</span></div><div><strong>smartschool</strong><small>ADMIN PORTAL</small></div></div>
      <section className="login-card">
        <div className="login-school-mark">{loginMode === 'platform' ? 'P' : 'S'}</div>
        <div className="login-mode-switch" aria-label="Login type">
          <button type="button" className={loginMode === 'platform' ? 'active' : ''} onClick={() => { setLoginMode('platform'); setLoginPassword(''); }}>Platform admin</button>
          <button type="button" className={loginMode === 'tenant' ? 'active' : ''} onClick={() => { setLoginMode('tenant'); setLoginPassword(''); }}>School admin</button>
        </div>
        <span className="eyebrow">{loginMode === 'platform' ? 'PLATFORM WORKSPACE' : 'TENANT WORKSPACE'}</span>
        <h1>Welcome back</h1>
        <p>{loginMode === 'platform' ? 'Sign in to create and manage tenant workspaces.' : 'Sign in to manage your school workspace.'}</p>
        <form onSubmit={async (event) => {
          event.preventDefault();
          if (!loginEmail.trim() || !loginPassword || (loginMode === 'tenant' && !tenantUniqueId.trim())) {
            setToast(loginMode === 'tenant'
              ? 'Enter your tenant ID, email and password to continue.'
              : 'Enter your platform email and password to continue.');
            return;
          }
          try {
            const result = loginMode === 'platform'
              ? await api.platformLogin(loginEmail.trim(), loginPassword)
              : await api.login(tenantUniqueId.trim(), loginEmail.trim(), loginPassword);
            if (!result.token) throw new Error('The API login response did not include a token.');
            const role: WorkspaceRole = loginMode === 'platform'
              ? 'PLATFORM_ADMIN'
              : jwtTenantRole(result.token);
            const loginResponse = asRecord(result);
            const loginUser = asRecord(getValue(loginResponse, 'user', 'account', 'profile'));
            const loginResponseName = asText(getValue(loginResponse, 'full_name', 'name', 'display_name', 'username')).trim()
              || [asText(getValue(loginResponse, 'first_name', 'firstName')), asText(getValue(loginResponse, 'last_name', 'lastName'))].filter(Boolean).join(' ')
              || asText(getValue(loginUser, 'full_name', 'name', 'display_name', 'username')).trim()
              || [asText(getValue(loginUser, 'first_name', 'firstName')), asText(getValue(loginUser, 'last_name', 'lastName'))].filter(Boolean).join(' ');
            const loggedInUserName = normalizeUserName(loginResponseName || jwtUserName(result.token) || loginEmail.trim());
            const loggedInTenantName = loginMode === 'tenant' ? asText(asRecord(result).tenant_name).trim() : '';
            const loggedInTenantAddress = loginMode === 'tenant' ? tenantAddressFromLogin(result) : '';
            setTenantName(loggedInTenantName);
            setTenantAddress(loggedInTenantAddress);
            setUserName(loggedInUserName);
            sessionStorage.removeItem(userNameKey);
            localStorage.removeItem(userNameKey);
            if (loggedInUserName) {
              (rememberDevice ? localStorage : sessionStorage).setItem(userNameKey, loggedInUserName);
            }
            sessionStorage.removeItem(tenantNameKey);
            localStorage.removeItem(tenantNameKey);
            sessionStorage.removeItem(tenantAddressKey);
            localStorage.removeItem(tenantAddressKey);
            if (loggedInTenantName) {
              (rememberDevice ? localStorage : sessionStorage).setItem(tenantNameKey, loggedInTenantName);
            }
            if (loggedInTenantAddress) {
              (rememberDevice ? localStorage : sessionStorage).setItem(tenantAddressKey, loggedInTenantAddress);
            }
            if (loginMode === 'tenant') localStorage.setItem('smartschool-lite-tenant', tenantUniqueId.trim());
            localStorage.setItem('smartschool-lite-role', role);
            setAccessToken(result.token, rememberDevice);
            setWorkspaceRole(role);
            setPage(role === 'PLATFORM_ADMIN' ? 'Tenants' : 'Dashboard');
            setApiSummary({ collected: null, pending: null });
            setSignedIn(true);
            setLoginPassword('');
          } catch (error) {
            setToast(error instanceof Error ? error.message : 'Unable to sign in.');
          }
        }}>
          {loginMode === 'tenant' && <label>Tenant ID<input value={tenantUniqueId} onChange={(event) => setTenantUniqueId(event.target.value)} placeholder="e.g. TNT-1" autoComplete="organization" required /></label>}
          <label>Email address<input type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="you@school.edu" autoComplete="username" required /></label>
          <label>Password<input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Enter your password" autoComplete="current-password" required /></label>
          <label className="remember-option"><input type="checkbox" checked={rememberDevice} onChange={(event) => setRememberDevice(event.target.checked)} /> Remember this device</label>
          <button className="button button-primary login-submit" type="submit">Sign in <Icon name="arrow" /></button>
        </form>
        <small className="login-footnote">{loginMode === 'platform' ? 'Platform administrators can manage tenant workspaces.' : 'School accounts can manage tenant-scoped data.'}</small>
      </section>
      <div className="login-footer">© 2025 SmartSchool Lite <span>Secure school administration</span></div>
      {modal === 'tenant' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal tenant-modal" onSubmit={createTenant} role="dialog" aria-modal="true" aria-labelledby="tenant-modal-title"><div className="modal-heading"><div><span className="eyebrow">TENANT MANAGEMENT</span><h2 id="tenant-modal-title">Create tenant</h2><p>Create a school tenant and its first administrator.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label>Tenant name<input value={tenantForm.name} onChange={(event) => setTenantForm({ ...tenantForm, name: event.target.value })} placeholder="Example School" required /></label><label>Tenant email<input type="email" value={tenantForm.email} onChange={(event) => setTenantForm({ ...tenantForm, email: event.target.value })} placeholder="school@example.com" required /></label><label>Plan ID<input type="number" min="1" value={tenantForm.planId} onChange={(event) => setTenantForm({ ...tenantForm, planId: event.target.value })} required /></label><label>Admin email<input type="email" value={tenantForm.adminEmail} onChange={(event) => setTenantForm({ ...tenantForm, adminEmail: event.target.value })} placeholder="admin@example.com" required /></label><label className="field-full">Admin password<input type="password" value={tenantForm.adminPassword} onChange={(event) => setTenantForm({ ...tenantForm, adminPassword: event.target.value })} placeholder="Create a strong password" required /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> Create tenant</button></div></form></div>}
      {modal === 'tenant-admin' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal tenant-modal" onSubmit={createTenantAdmin} role="dialog" aria-modal="true" aria-labelledby="tenant-admin-modal-title"><div className="modal-heading"><div><span className="eyebrow">TENANT MANAGEMENT</span><h2 id="tenant-admin-modal-title">Create tenant admin</h2><p>Add another administrator to the current tenant.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label className="field-full">Admin email<input type="email" value={tenantAdminForm.email} onChange={(event) => setTenantAdminForm({ ...tenantAdminForm, email: event.target.value })} placeholder="another-admin@example.com" required /></label><label className="field-full">Admin password<input type="password" value={tenantAdminForm.password} onChange={(event) => setTenantAdminForm({ ...tenantAdminForm, password: event.target.value })} placeholder="Create a strong password" required /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> Create admin</button></div></form></div>}
      {toast && <div className={`toast toast-${toastType}`} role="status" aria-live={toastType === 'error' ? 'assertive' : 'polite'}><span className={`toast-icon toast-icon-${toastType}`}><Icon name={toastType === 'success' ? 'check' : 'close'} /></span><strong className="toast-label">{toastType === 'success' ? 'SUCCESS' : 'ERROR'}</strong><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast('')}><Icon name="close" /></button></div>}
    </main>;
  }

  return (
    <div className="app-shell">
      {mobileNav && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark">S<span>.</span></div><div><strong>smartschool</strong><small>ADMIN PORTAL</small></div></div>
        <div className="school-switch"><div className="school-avatar">{workspaceRole !== 'PLATFORM_ADMIN' && schoolLogoUrl ? <img src={schoolLogoUrl} alt={`${tenantName || 'School'} logo`} onError={() => setSchoolLogoUrl('')} /> : workspaceRole === 'PLATFORM_ADMIN' ? 'P' : (tenantName || 'T').charAt(0).toUpperCase()}</div><div className="school-label"><strong>{workspaceRole === 'PLATFORM_ADMIN' ? 'Platform workspace' : tenantName || 'Tenant workspace'}</strong><span>{workspaceRole === 'PLATFORM_ADMIN' ? 'All tenants' : 'School workspace'}</span></div><Icon name="chevron" /></div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {((workspaceRole === 'PLATFORM_ADMIN'
            ? ['Tenants']
            : workspaceRole === 'TENANT_ADMIN'
              ? ['Dashboard', 'Students', 'Class masters', 'Fee structures', 'Fee dues', 'School profile', 'Announcements']
              : ['Dashboard', 'Students', 'Fee structures', 'Fee dues']) as Page[]).map((item) => (
            <button key={item} className={`nav-item ${page === item ? 'active' : ''}`} onClick={() => { setPage(item); setMobileNav(false); }}>
              <Icon name={item === 'Dashboard' ? 'grid' : item === 'Students' || item === 'Tenants' || item === 'Class masters' || item === 'Announcements' ? 'users' : item === 'Fee structures' ? 'wallet' : item === 'School profile' ? 'file' : 'receipt'} />
              <span>{item}</span>
              {item === 'Students' && <span className="nav-count">{students.length}</span>}
              {item === 'Fee dues' && <span className="nav-count">{outstandingDues.length}</span>}
            </button>
          ))}
          {workspaceRole === 'TENANT_ADMIN' && <button className="nav-item" onClick={() => setModal('tenant-admin')}><Icon name="users" /><span>Create tenant admin</span></button>}
        </nav>
        <div className="sidebar-bottom">
          <button className="nav-item password-nav" onClick={() => { setPasswordForm({ current: '', next: '', confirm: '' }); setModal('password'); }}><Icon name="check" /><span>Change password</span></button>
          <button className="user-profile" onClick={() => { setAccessToken(''); sessionStorage.removeItem(userNameKey); localStorage.removeItem(userNameKey); localStorage.removeItem('smartschool-lite-role'); setUserName(''); setSignedIn(false); setWorkspaceRole('TENANT_ADMIN'); setPage('Dashboard'); setLoginMode('tenant'); setData(loadData()); setApiSummary({ collected: null, pending: null }); }} aria-label="Sign out"><div className="avatar avatar-user">{profileInitials}</div><span><strong>{roleDisplayName(workspaceRole)}</strong><small>Sign out</small></span><Icon name="arrow" /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Icon name="menu" /></button>
          <div className="breadcrumb"><span>Workspace</span><Icon name="chevron" /><strong>{page}</strong></div>
          <div className="topbar-right"><span className="today-label"><Icon name="calendar" /> {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span><button className="icon-button notification-button" aria-label="Notifications" onClick={() => setToast('You’re all caught up!', 'success')}><Icon name="bell" /><i /></button><div className="topbar-divider" /><div className="avatar avatar-user top-avatar">{profileInitials}</div></div>
        </header>

        <div className="content">
          {page === 'Dashboard' && <DashboardPage
            students={students}
            userName={userName}
            totalCollected={totalCollected}
            totalPending={totalPending}
            onAddStudent={openNewStudent}
            onViewStudents={(status) => { setPage('Students'); if (status) setStatusFilter(status); }}
            onOpenStudent={(student) => { setSelectedStudent(student); setProfileTab('Profile'); setModal('profile'); }}
          />}
          {page === 'Students' && <StudentsPage
            students={students}
            filteredStudents={filteredStudents}
            search={search}
            classFilter={classFilter}
            statusFilter={statusFilter}
            onSearchChange={setSearch}
            onClassFilterChange={setClassFilter}
            onStatusFilterChange={setStatusFilter}
            onExport={exportStudents}
            onAddStudent={openNewStudent}
            onBulkOnboard={() => { setBulkFile(null); setModal('bulk'); }}
            onOpenStudent={(student) => { setSelectedStudent(student); setProfileTab('Profile'); setModal('profile'); }}
          />}
          {page === 'Class masters' && <ClassManagementPage
            classes={data.classes}
            className={classFormName}
            editingClass={editingClass}
            saving={classSaving}
            deleteTarget={classDeleteTarget}
            deleting={classDeleting}
            onNameChange={setClassFormName}
            onSubmit={saveClass}
            onEdit={editClass}
            onRequestDelete={setClassDeleteTarget}
            onCancelEdit={() => { setEditingClass(null); setClassFormName(''); }}
            onCancelDelete={() => setClassDeleteTarget(null)}
            onConfirmDelete={deleteClass}
          />}
          {page === 'Fee structures' && <FeeStructuresPage
            classes={data.classes}
            structures={data.structures}
            onAddStructure={() => openStructureForm()}
            onEditStructure={openStructureForm}
            onViewClassDues={(className) => { setPage('Fee dues'); setClassFilter(className); }}
          />}
          {page === 'Tenants' && <TenantManagementPage
            tenants={tenantSummaries}
            plans={tenantPlans}
            plansLoading={tenantPlansLoading}
            loading={tenantsLoading}
            page={tenantPage}
            hasNextPage={tenantRecords.length >= tenantPageSize}
            onPageChange={setTenantPage}
            form={tenantForm}
            editingTenantId={editingTenantId}
            formLoading={tenantFormLoading}
            saving={tenantSaving}
            onFieldChange={(field, value) => setTenantForm((current) => ({ ...current, [field]: value }))}
            onSubmit={createTenant}
            onEditTenant={editTenant}
            onDeleteTenant={(tenant) => setTenantDeleteTarget({ id: tenant.id, name: tenant.name })}
            onCancelEdit={() => { setEditingTenantId(''); setTenantForm(emptyTenantForm()); }}
            onClearForm={() => setTenantForm(emptyTenantForm())}
          />}
          {page === 'Fee dues' && <FeeDuesPage
            students={students}
            dues={data.dues}
            search={search}
            classFilter={classFilter}
            dueFilter={dueFilter}
            totalPending={totalPending}
            totalCollected={totalCollected}
            outstandingDues={outstandingDues}
            studentFor={studentFor}
            onSearchChange={setSearch}
            onClassFilterChange={setClassFilter}
            onDueFilterChange={setDueFilter}
            onGenerateDues={() => {
              const now = new Date();
              const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
              setGenerationForm({
                cycle: 'Monthly',
                dueDate: `${today().slice(0, 7)}-${String(lastDay).padStart(2, '0')}`,
                cycleLabel: `${now.toLocaleString('en-IN', { month: 'short' })}-${now.getFullYear()}`,
              });
              setModal('generate-dues');
            }}
            onRecordPayment={openPayment}
            onOpenStudentFees={(student) => { setSelectedStudent(student); setProfileTab('Fees'); setModal('profile'); }}
          />}
          {page === 'School profile' && <SchoolProfilePage
            onNotify={notifyPage}
            onUpdated={updateSchoolIdentity}
            logoUrl={schoolLogoUrl}
            signatureUrl={schoolSignatureUrl}
            onBrandUpdate={refreshSchoolBrand}
          />}
          {page === 'Announcements' && <AnnouncementsPage classes={data.classes} onNotify={notifyPage} />}
          <footer className="page-footer"><span>© 2025 SmartSchool Lite</span><span>Made for schools, with care <b>♥</b></span></footer>
        </div>
      </main>

      {tenantDeleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !tenantDeleting) setTenantDeleteTarget(null); }}>
        <section className="modal tenant-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="tenant-delete-title">
          <div className="modal-heading">
            <div><span className="eyebrow">TENANT MANAGEMENT</span><h2 id="tenant-delete-title">Delete tenant?</h2><p>This permanently deletes {tenantDeleteTarget.name}.</p></div>
          </div>
          <div className="tenant-confirm-actions">
            <button type="button" className="button button-secondary" disabled={tenantDeleting} onClick={() => setTenantDeleteTarget(null)}>Cancel</button>
            <button type="button" className="button button-danger" disabled={tenantDeleting} onClick={deleteTenant}>{tenantDeleting ? 'Deleting…' : 'Delete tenant'}</button>
          </div>
        </section>
      </div>}

      {modal === 'password' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal tenant-modal" onSubmit={changePassword} role="dialog" aria-modal="true" aria-labelledby="password-modal-title"><div className="modal-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h2 id="password-modal-title">Change password</h2><p>Use a unique password with at least 12 characters.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label className="field-full">Current password<input type="password" autoComplete="current-password" value={passwordForm.current} onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })} required /></label><label>New password<input type="password" autoComplete="new-password" minLength={12} value={passwordForm.next} onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })} required /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} value={passwordForm.confirm} onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })} required /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> Update password</button></div></form></div>}

      {modal === 'bulk' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !bulkUploading) setModal(null); }}><form className="modal tenant-modal" onSubmit={(event) => { event.preventDefault(); void bulkOnboardStudents(); }} role="dialog" aria-modal="true" aria-labelledby="bulk-modal-title"><div className="modal-heading"><div><span className="eyebrow">SCHOOL DIRECTORY</span><h2 id="bulk-modal-title">Bulk student onboarding</h2><p>Upload a CSV with up to 500 student rows. Invalid batches are rejected by the API.</p></div><button type="button" className="icon-button" aria-label="Close" disabled={bulkUploading} onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="bulk-upload-content"><p>Required columns: <code>first_name, last_name, dob, gender, class_name, parent_name, parent_phone, admission_year</code>. Optional: section, address, parent_whatsapp_opt_in. WhatsApp opt-in must be explicit.</p><label className="bulk-file-picker"><Icon name="upload" /><span>{bulkFile?.name || 'Choose a student CSV file'}</span><input type="file" accept=".csv,text/csv" onChange={(event) => setBulkFile(event.target.files?.[0] || null)} /></label><button type="button" className="text-button" onClick={downloadStudentTemplate}><Icon name="download" /> Download CSV template</button></div><div className="modal-footer"><button type="button" className="button button-secondary" disabled={bulkUploading} onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit" disabled={!bulkFile || bulkUploading}><Icon name="upload" />{bulkUploading ? 'Uploading…' : 'Upload and onboard'}</button></div></form></div>}

      {modal === 'generate-dues' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal tenant-modal" onSubmit={(event) => { event.preventDefault(); void generateDues(generationForm.cycle, generationForm.dueDate, generationForm.cycleLabel); }} role="dialog" aria-modal="true" aria-labelledby="generate-dues-title"><div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="generate-dues-title">Generate fee dues</h2><p>Active individual student fees take precedence over class fees.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label>Billing cycle<select value={generationForm.cycle} onChange={(event) => { const cycle = event.target.value as 'Monthly' | 'Term'; setGenerationForm({ ...generationForm, cycle, cycleLabel: cycle === 'Term' ? `Term 1 / ${new Date().getFullYear()}-${new Date().getFullYear() + 1}` : `${new Date().toLocaleString('en-IN', { month: 'short' })}-${new Date().getFullYear()}` }); }}><option>Monthly</option><option>Term</option></select></label><label>Due date<input type="date" value={generationForm.dueDate} onChange={(event) => setGenerationForm({ ...generationForm, dueDate: event.target.value })} required /></label>{generationForm.cycle === 'Term' && <label className="field-full">Term label<input value={generationForm.cycleLabel} onChange={(event) => setGenerationForm({ ...generationForm, cycleLabel: event.target.value })} placeholder="Term 1 / 2026-2027" required /></label>}</div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="calendar" /> Generate dues</button></div></form></div>}

      {modal === 'tenant' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal tenant-modal" onSubmit={createTenant} role="dialog" aria-modal="true" aria-labelledby="tenant-modal-title"><div className="modal-heading"><div><span className="eyebrow">TENANT MANAGEMENT</span><h2 id="tenant-modal-title">Create tenant</h2><p>Create a school tenant and its first administrator.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label>Tenant name<input value={tenantForm.name} onChange={(event) => setTenantForm({ ...tenantForm, name: event.target.value })} placeholder="Example School" required /></label><label>Tenant email<input type="email" value={tenantForm.email} onChange={(event) => setTenantForm({ ...tenantForm, email: event.target.value })} placeholder="school@example.com" required /></label><label>Plan ID<input type="number" min="1" value={tenantForm.planId} onChange={(event) => setTenantForm({ ...tenantForm, planId: event.target.value })} required /></label><label>Admin email<input type="email" value={tenantForm.adminEmail} onChange={(event) => setTenantForm({ ...tenantForm, adminEmail: event.target.value })} placeholder="admin@example.com" required /></label><label className="field-full">Admin password<input type="password" value={tenantForm.adminPassword} onChange={(event) => setTenantForm({ ...tenantForm, adminPassword: event.target.value })} placeholder="Create a strong password" required /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> Create tenant</button></div></form></div>}

      {modal === 'tenant-admin' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal tenant-modal" onSubmit={createTenantAdmin} role="dialog" aria-modal="true" aria-labelledby="tenant-admin-modal-title"><div className="modal-heading"><div><span className="eyebrow">TENANT MANAGEMENT</span><h2 id="tenant-admin-modal-title">Create tenant admin</h2><p>Add another administrator to the current tenant.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="form-grid"><label className="field-full">Admin email<input type="email" value={tenantAdminForm.email} onChange={(event) => setTenantAdminForm({ ...tenantAdminForm, email: event.target.value })} placeholder="another-admin@example.com" required /></label><label className="field-full">Admin password<input type="password" value={tenantAdminForm.password} onChange={(event) => setTenantAdminForm({ ...tenantAdminForm, password: event.target.value })} placeholder="Create a strong password" required /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> Create admin</button></div></form></div>}

      {modal === 'student' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal admission-modal" role="dialog" aria-modal="true" aria-labelledby="student-modal-title"><div className="modal-heading"><div><span className="eyebrow">{editingStudent ? 'STUDENT RECORD' : 'NEW ADMISSION'}</span><h2 id="student-modal-title">{editingStudent ? 'Edit student details' : 'Add a student'}</h2><p>{editingStudent ? 'Update this student’s profile and contact details.' : 'Enter student details to create a new admission record.'}</p></div><button className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div><div className="stepper">{['Basic details', 'Parent details', 'Documents', 'Review'].map((label, index) => <div key={label} className={`stepper-item ${step === index + 1 ? 'step-active' : ''} ${step > index + 1 ? 'step-done' : ''}`}><span>{step > index + 1 ? <Icon name="check" /> : index + 1}</span><small>{label}</small></div>)}</div>
        {step === 1 && <div className="form-grid">
          <label>First name <b>*</b><input autoFocus value={draft.firstName} onChange={(event) => setDraft({ ...draft, firstName: event.target.value })} placeholder="e.g. Aarav" /></label>
          <label>Last name <b>*</b><input value={draft.lastName} onChange={(event) => setDraft({ ...draft, lastName: event.target.value })} placeholder="e.g. Sharma" /></label>
          <label>Date of birth <b>*</b><input type="date" value={draft.dob} onChange={(event) => setDraft({ ...draft, dob: event.target.value })} /></label>
          <label>Gender<select value={draft.gender} onChange={(event) => setDraft({ ...draft, gender: event.target.value })}><option>Female</option><option>Male</option><option>Other</option></select></label>
          <label>Class<select className="student-class-select" value={draft.className} onChange={(event) => setDraft({ ...draft, className: event.target.value })} required>
            <option value="">Select a class</option>
            {draft.className && !data.classes.some((classMaster) => classMaster.name === draft.className) && <option value={draft.className}>{draft.className} (not in class masters)</option>}
            {data.classes.map((classMaster) => <option key={classMaster.id} value={classMaster.name}>{classMaster.name}</option>)}
          </select></label>
          <label>Section<select value={draft.section} onChange={(event) => setDraft({ ...draft, section: event.target.value })}>{['A', 'B', 'C', 'D'].map((section) => <option key={section}>{section}</option>)}</select></label>
          <div className="student-class-fee" aria-live="polite">
            <strong>Fees for {selectedClass?.name || 'selected class'}</strong>
            {selectedClassStructures.length
              ? <><div className="student-class-fee-list">{selectedClassStructures.map((structure) => <div key={structure.id}><span>{structure.cycle} fee</span><strong>{money(structure.components.reduce((sum, component) => sum + component.amount, 0))}</strong></div>)}</div><p>Fee dues use the active fee structure mapped to this class.</p></>
              : <p>{selectedClass ? 'No fee structure is mapped to this class yet.' : 'Select a class master to see its mapped fee.'} Fee dues will use the active fee structure mapped to the selected class.</p>}
          </div>
          {!data.classes.length && <p className="form-hint field-full">No class masters are available. Ask a school admin to create one before adding a student.</p>}
        </div>}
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
            {draftDocuments.length > 0 && <div className="uploaded-files">{draftDocuments.map((name, index) => {
              const preview = documentPreviews.find((item) => item.name === name);
              return <div key={`${name}-${index}`}>{preview?.preview ? <img className="document-thumb" src={preview.preview} alt={`Compressed preview of ${name}`} /> : <Icon name="file" />}{name}<span>Ready</span></div>;
            })}</div>}
            <div className="consent-note"><span>i</span><p>Aadhaar is optional. Only upload identity documents with parent or guardian consent.</p></div>
          </div>
        )}
        {step === 4 && <div className="review-card"><div className="review-student"><span className="avatar avatar-new">{(draft.firstName.charAt(0) + draft.lastName.charAt(0)).toUpperCase() || 'ST'}</span><span><strong>{draft.firstName} {draft.lastName}</strong><small>Class {draft.className} · Section {draft.section}</small></span><span className={`badge badge-${(editingStudent?.status || 'Pending').toLowerCase()}`}><i className="badge-dot" />{editingStudent?.status || 'Pending'}</span></div><div><span>Date of birth</span><strong>{draft.dob || '—'}</strong></div><div><span>Parent / guardian</span><strong>{draft.parentName || '—'}</strong></div><div><span>Phone number</span><strong>{draft.parentPhone || '—'}</strong></div><div><span>Documents</span><strong>{draft.documents?.length || 0} uploaded</strong></div></div>}
        <div className="modal-footer"><button className="button button-secondary" onClick={() => step === 1 ? setModal(null) : setStep(step - 1)}>{step === 1 ? 'Cancel' : 'Back'}</button>{step < 4 ? <button className="button button-primary" onClick={() => { if (step === 1 && (!draft.firstName.trim() || !draft.lastName.trim() || !draft.dob)) { setToast('Please complete the required student details.'); return; } if (step === 2 && (!draft.parentName.trim() || !draft.parentPhone.trim())) { setToast('Please enter a parent name and phone number.'); return; } setStep(step + 1); }}>Continue <Icon name="arrow" /></button> : <button className="button button-primary" onClick={createStudent}><Icon name="check" /> {editingStudent ? 'Save changes' : 'Submit admission'}</button>}</div>
      </section></div>}

      {modal === 'structure' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setModal(null); setEditingStructure(null); } }}>
        <form className="modal structure-modal" onSubmit={addStructure} role="dialog" aria-modal="true" aria-labelledby="structure-modal-title">
          <div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="structure-modal-title">{editingStructure ? 'Edit fee structure' : newStructure.studentId ? 'Customize student fee' : 'New fee structure'}</h2><p>{newStructure.studentId ? `Set an individual fee for ${fullName(data.students.find((student) => student.id === newStructure.studentId) || selectedStudent || { firstName: 'the', lastName: 'student' } as Student)}. This takes precedence over the class fee.` : 'Map a fee structure to a class master.'}</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => { setModal(null); setEditingStructure(null); }}><Icon name="close" /></button></div>
          <div className="form-grid">
            {newStructure.studentId
              ? <label className="field-full">Student<select value={newStructure.studentId} disabled><option value={newStructure.studentId}>{fullName(data.students.find((student) => student.id === newStructure.studentId) || selectedStudent || { firstName: 'Selected', lastName: 'student' } as Student)}</option></select></label>
              : <label>Class master<select value={newStructure.classId} onChange={(event) => setNewStructure({ ...newStructure, classId: event.target.value })} required>{data.classes.map((classMaster) => <option key={classMaster.id} value={classMaster.id}>{classMaster.name}</option>)}</select></label>}
            <label>Billing cycle<select value={newStructure.cycle} onChange={(event) => setNewStructure({ ...newStructure, cycle: event.target.value })}><option>Monthly</option><option>Quarterly</option><option>Annual</option><option>Term</option></select></label>
            <label>Tuition fee <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.tuition} onChange={(event) => setNewStructure({ ...newStructure, tuition: event.target.value })} /></span></label>
            <label>Transport <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.transport} onChange={(event) => setNewStructure({ ...newStructure, transport: event.target.value })} /></span></label>
            <label>Activities <span className="input-prefix"><i>₹</i><input type="number" min="0" value={newStructure.activities} onChange={(event) => setNewStructure({ ...newStructure, activities: event.target.value })} /></span></label>
            <label>Effective from<input type="date" value={newStructure.effectiveFrom} onChange={(event) => setNewStructure({ ...newStructure, effectiveFrom: event.target.value })} /></label>
          </div>
          <div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => { setModal(null); setEditingStructure(null); }}>Cancel</button><button className="button button-primary" type="submit"><Icon name="check" /> {editingStructure ? 'Save changes' : 'Save structure'}</button></div>
        </form>
      </div>}
      {modal === 'payment' && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><form className="modal payment-modal" onSubmit={submitPayment} role="dialog" aria-modal="true" aria-labelledby="payment-modal-title"><div className="modal-heading"><div><span className="eyebrow">FEES & BILLING</span><h2 id="payment-modal-title">{editingPayment ? 'Adjust receipt amount' : 'Record a payment'}</h2><p>{editingPayment ? 'Update the collected amount. The outstanding balance will be recalculated.' : 'Save a payment and generate a receipt for this student.'}</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button></div>{selectedStudent && <div className="payment-student"><span className={`avatar avatar-${selectedStudent.id}`}>{selectedStudent.photo}</span><span><strong>{fullName(selectedStudent)}</strong><small>{selectedStudent.admissionNo} · Class {selectedStudent.className}</small></span><span className="payment-balance">{money(paymentAmountLimit)}<small>{editingPayment ? 'maximum' : 'remaining'}</small></span></div>}<div className="form-grid"><label className="field-full">Fee due<select value={paymentForm.dueId} disabled={Boolean(editingPayment)} onChange={(event) => { const due = data.dues.find((item) => item.id === event.target.value); setPaymentForm({ ...paymentForm, dueId: event.target.value, amount: due ? String(dueBalance(due)) : '' }); const student = due ? studentFor(due.studentId) : null; setSelectedStudent(student || null); }} required>{data.dues.filter((due) => editingPayment ? due.id === paymentForm.dueId : dueBalance(due) > 0).map((due) => { const student = studentFor(due.studentId); return student ? <option key={due.id} value={due.id}>{fullName(student)} · {due.cycle} · Balance {money(dueBalance(due))}</option> : null; })}</select></label><label>Amount received <span className="input-prefix"><i>₹</i><input type="number" min="1" max={paymentAmountLimit} value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} required /></span><small className="field-note">{editingPayment ? 'The total payment cannot exceed the due.' : 'Partial payments are accepted.'}</small></label><label>Payment date<input type="date" value={paymentForm.date} onChange={(event) => setPaymentForm({ ...paymentForm, date: event.target.value })} required /></label><label>Payment mode<select value={paymentForm.mode} onChange={(event) => setPaymentForm({ ...paymentForm, mode: event.target.value })}><option>Cash</option><option>UPI</option><option>Bank transfer</option></select></label><label>Reference number <span className="optional">(optional)</span><input value={paymentForm.reference} onChange={(event) => setPaymentForm({ ...paymentForm, reference: event.target.value })} placeholder="Transaction ID" /></label><label className="field-full">Remarks <span className="optional">(optional)</span><input value={paymentForm.remarks} onChange={(event) => setPaymentForm({ ...paymentForm, remarks: event.target.value })} placeholder="Add a note about this payment" /></label></div><div className="modal-footer"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" type="submit"><Icon name="receipt" /> {editingPayment ? 'Update receipt' : 'Record & generate receipt'}</button></div></form></div>}

      {modal === 'receipt' && selectedReceipt && <PaymentReceipt
        tenantName={tenantName}
        tenantAddress={tenantAddress}
        payment={selectedReceipt}
        student={receiptStudent}
        cycle={receiptDue?.cycle}
        components={receiptStructure?.components || []}
        amountInWords={numberToWords(selectedReceipt.amount)}
        logoUrl={schoolLogoUrl}
        signatureUrl={schoolSignatureUrl}
        canAdjust={workspaceRole === 'TENANT_ADMIN'}
        onAdjust={() => openPaymentEdit(selectedReceipt)}
        onClose={() => setModal(null)}
        onPrint={() => window.print()}
      />}

      {modal === 'profile' && selectedStudent && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}><section className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title"><div className="profile-cover"><button className="icon-button profile-close" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button><span className={`avatar profile-avatar avatar-${selectedStudent.id}`}>{selectedStudent.photo}</span></div><div className="profile-head"><div><h2 id="profile-title">{fullName(selectedStudent)}</h2><p>{selectedStudent.admissionNo} · Class {selectedStudent.className} - {selectedStudent.section}</p></div><StatusBadge status={selectedStudent.status} /></div><div className="profile-tabs">{['Profile', 'Documents', 'Fees'].map((tab) => <button key={tab} className={profileTab === tab ? 'selected' : ''} onClick={() => setProfileTab(tab)}>{tab}{tab === 'Documents' && <span>{selectedStudent.documents.length}</span>}</button>)}</div><div className="profile-content">{profileTab === 'Profile' && <><div className="profile-section-title">Student information</div><div className="profile-detail-grid"><div><small>Date of birth</small><strong>{new Date(`${selectedStudent.dob}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong></div><div><small>Gender</small><strong>{selectedStudent.gender}</strong></div><div><small>Admission year</small><strong>{selectedStudent.admissionYear}</strong></div><div><small>Admission status</small><strong>{selectedStudent.status}</strong></div></div><div className="profile-section-title">Parent / guardian</div><div className="profile-detail-grid"><div><small>Full name</small><strong>{selectedStudent.parentName}</strong></div><div><small>Phone number</small><strong>{selectedStudent.parentPhone}</strong></div><div className="detail-wide"><small>Home address</small><strong>{selectedStudent.address || '—'}</strong></div></div></>}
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
          {profileTab === 'Fees' && <><div className="fees-tab-top"><div><small>OUTSTANDING BALANCE</small><strong>{money(data.dues.filter((due) => due.studentId === selectedStudent.id).reduce((sum, due) => sum + dueBalance(due), 0))}</strong></div><div className="heading-actions"><button className="button button-secondary" onClick={() => openStudentFeeForm(selectedStudent)}><Icon name="plus" /> Customize fee</button><button className="button button-primary" onClick={() => openPayment(selectedStudent)}><Icon name="plus" /> Record payment</button></div></div><div className="profile-section-title">Student-specific fee schedules</div>{data.structures.filter((structure) => structure.studentId === selectedStudent.id).map((structure) => <div className="profile-due-row" key={structure.id}><span><strong>{structure.cycle} custom fee</strong><small>Effective {structure.effectiveFrom}</small></span><span><strong>{money(structure.components.reduce((sum, component) => sum + component.amount, 0))}</strong><small>{structure.components.map((component) => component.name).join(', ')}</small></span><button className="row-action" onClick={() => openStructureForm(structure)}>Edit fee</button></div>)}{!data.structures.some((structure) => structure.studentId === selectedStudent.id) && <p className="announcement-empty">No individual fee overrides. The class schedule will apply.</p>}<div className="profile-section-title">Fee dues</div>{data.dues.filter((due) => due.studentId === selectedStudent.id).map((due) => <div className="profile-due-row" key={due.id}><span><strong>{due.cycle}</strong><small>Due {new Date(`${due.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></span><span><strong>{money(due.amount)}</strong><small>{money(dueBalance(due))} remaining</small></span><span className={`badge badge-${dueStatus(due).toLowerCase()}`}><i className="badge-dot" />{dueStatus(due)}</span></div>)}<div className="profile-section-title">Payment history</div>{data.payments.filter((payment) => payment.studentId === selectedStudent.id).map((payment) => <button className="profile-payment-row" key={payment.id} onClick={() => { setSelectedReceipt(payment); setModal('receipt'); }}><span className="payment-check"><Icon name="check" /></span><span><strong>{payment.receiptNo}</strong><small>{payment.mode} · {new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><strong>{money(payment.amount)}</strong><Icon name="chevron" /></button>)}</>}
        </div><div className="profile-footer"><button className="button button-secondary" onClick={() => openStudentEdit(selectedStudent)}>Edit details</button>{selectedStudent.status !== 'Approved' && selectedStudent.status !== 'Rejected' ? <><button className="button button-secondary" onClick={() => updateAdmissionStatus(selectedStudent, 'Rejected')}>Reject application</button><button className="button button-primary" onClick={() => updateAdmissionStatus(selectedStudent, selectedStudent.status === 'Pending' ? 'Verified' : 'Approved')}><Icon name="check" /> {selectedStudent.status === 'Pending' ? 'Mark as verified' : 'Approve admission'}</button></> : <button className="button button-primary" onClick={() => setModal(null)}>Close profile</button>}</div></section></div>}

      {toast && <div className={`toast toast-${toastType}`} role="status" aria-live={toastType === 'error' ? 'assertive' : 'polite'}><span className={`toast-icon toast-icon-${toastType}`}><Icon name={toastType === 'success' ? 'check' : 'close'} /></span><strong className="toast-label">{toastType === 'success' ? 'SUCCESS' : 'ERROR'}</strong><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast('')}><Icon name="close" /></button></div>}
      <div className="online-indicator"><i /> Connected to SmartSchool API</div>
    </div>
  );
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
