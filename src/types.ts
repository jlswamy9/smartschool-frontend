export type Status = 'Approved' | 'Pending' | 'Verified' | 'Rejected';

export type Student = {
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

export type FeeStructure = {
  id: string;
  classId: string;
  className: string;
  cycle: 'Monthly' | 'Quarterly' | 'Annual' | 'Term';
  studentId?: string;
  studentName?: string;
  components: { name: string; amount: number }[];
  effectiveFrom: string;
  effectiveTo: string;
};

export type ClassMaster = {
  id: string;
  name: string;
};

export type FeeDue = {
  id: string;
  studentId: string;
  structureId: string;
  amount: number;
  paid: number;
  dueDate: string;
  cycle: string;
};

export type Payment = {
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

export type SchoolData = {
  classes: ClassMaster[];
  students: Student[];
  structures: FeeStructure[];
  dues: FeeDue[];
  payments: Payment[];
};

export type Page = 'Dashboard' | 'Students' | 'Class masters' | 'Fee structures' | 'Fee dues' | 'Tenants' | 'School profile' | 'Announcements';
export type LoginMode = 'platform' | 'tenant';
export type WorkspaceRole = 'PLATFORM_ADMIN' | 'TENANT_ADMIN' | 'CLERK';
export type ApiRecord = Record<string, unknown>;

export type TenantForm = {
  name: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
  planId: string;
  adminEmail: string;
  adminPassword: string;
};

export type TenantSummary = {
  id: string;
  name: string;
  email: string;
  planName: string;
};

export type TenantPlan = {
  id: number;
  name: string;
};
