import React, { FormEventHandler } from 'react';
import Icon from '../components/Icon';
import { TenantForm, TenantPlan, TenantSummary } from '../types';

type Props = {
  tenants: TenantSummary[];
  plans: TenantPlan[];
  plansLoading: boolean;
  loading: boolean;
  page: number;
  hasNextPage: boolean;
  onPageChange: (page: number) => void;
  form: TenantForm;
  editingTenantId: string;
  formLoading: boolean;
  saving: boolean;
  onFieldChange: (field: keyof TenantForm, value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onEditTenant: (tenantId: string) => void;
  onDeleteTenant: (tenant: TenantSummary) => void;
  onCancelEdit: () => void;
  onClearForm: () => void;
};

export default function TenantManagementPage({
  tenants,
  plans,
  plansLoading,
  loading,
  page,
  hasNextPage,
  onPageChange,
  form,
  editingTenantId,
  formLoading,
  saving,
  onFieldChange,
  onSubmit,
  onEditTenant,
  onDeleteTenant,
  onCancelEdit,
  onClearForm,
}: Props) {
  return <>
    <div className="page-heading heading-with-action">
      <div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>Tenants</h1><p>Create and configure tenant school workspaces.</p></div>
    </div>
    <section className="tenant-page-grid">
      <section className="panel tenant-list-panel">
        <div className="panel-heading"><div><h2>Tenant workspaces</h2><p>{tenants.length} tenants on this page</p></div></div>
        {loading && <p role="status">Loading tenants…</p>}
        {!loading && tenants.length === 0 && <p>No tenant workspaces found.</p>}
        {!loading && tenants.map((tenant) => <div className="tenant-list-item" key={tenant.id}>
          <div className="tenant-list-details">
            <strong>{tenant.name}</strong>
            {tenant.email && <small>{tenant.email}</small>}
            <small>{tenant.planName || 'Plan not set'}</small>
          </div>
          <div className="tenant-row-actions">
            <button type="button" className="button button-secondary" disabled={!tenant.id} onClick={() => onEditTenant(tenant.id)}>Edit</button>
            <button type="button" className="button button-danger" disabled={!tenant.id} onClick={() => onDeleteTenant(tenant)}>Delete</button>
          </div>
        </div>)}
        <div className="tenant-pagination">
          <button type="button" className="button button-secondary" disabled={loading || page === 0} onClick={() => onPageChange(Math.max(0, page - 1))}>Previous</button>
          <span>Page {page + 1}</span>
          <button type="button" className="button button-secondary" disabled={loading || !hasNextPage} onClick={() => onPageChange(page + 1)}>Next</button>
        </div>
      </section>
      <form className="panel tenant-create-panel" onSubmit={onSubmit}>
        <div className="panel-heading"><div><h2>{editingTenantId ? 'Edit tenant' : 'Create a tenant'}</h2><p>{editingTenantId ? `Update workspace ${form.name || 'this tenant'}.` : 'Set up a school and its first administrator.'}</p></div></div>
        {formLoading && <p role="status">Loading tenant details…</p>}
        <div className="tenant-create-form">
          <label>Tenant name<input value={form.name} onChange={(event) => onFieldChange('name', event.target.value)} placeholder="Example School" required disabled={formLoading} /></label>
          <label>Tenant email<input type="email" value={form.email} onChange={(event) => onFieldChange('email', event.target.value)} placeholder="school@example.com" required disabled={formLoading} /></label>
          <label>Phone<input type="tel" value={form.phone} onChange={(event) => onFieldChange('phone', event.target.value)} placeholder="School phone" disabled={formLoading} /></label>
          <label>Plan<select value={form.planId} onChange={(event) => onFieldChange('planId', event.target.value)} required disabled={formLoading || plansLoading || plans.length === 0}>
            {plansLoading && <option value="">Loading plans…</option>}
            {!plansLoading && plans.length === 0 && <option value="">No plans available</option>}
            {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
          </select></label>
          <label className="tenant-field-full">Address line 1<input value={form.addressLine1} onChange={(event) => onFieldChange('addressLine1', event.target.value)} disabled={formLoading} /></label>
          <label className="tenant-field-full">Address line 2<input value={form.addressLine2} onChange={(event) => onFieldChange('addressLine2', event.target.value)} disabled={formLoading} /></label>
          <label>City<input value={form.city} onChange={(event) => onFieldChange('city', event.target.value)} disabled={formLoading} /></label>
          <label>State<input value={form.state} onChange={(event) => onFieldChange('state', event.target.value)} disabled={formLoading} /></label>
          <label>Country<input value={form.country} onChange={(event) => onFieldChange('country', event.target.value)} disabled={formLoading} /></label>
          <label>ZIP code<input value={form.zipCode} onChange={(event) => onFieldChange('zipCode', event.target.value)} disabled={formLoading} /></label>
          {!editingTenantId && <>
            <label>First admin email<input type="email" value={form.adminEmail} onChange={(event) => onFieldChange('adminEmail', event.target.value)} placeholder="school-admin@example.com" required /></label>
            <label>Admin password<input type="password" minLength={12} value={form.adminPassword} onChange={(event) => onFieldChange('adminPassword', event.target.value)} placeholder="At least 12 characters" required /></label>
          </>}
        </div>
        <div className="tenant-create-actions">
          {editingTenantId
            ? <button type="button" className="button button-secondary" onClick={onCancelEdit}>Cancel edit</button>
            : <button type="button" className="button button-secondary" onClick={onClearForm}>Clear</button>}
          <button type="submit" className="button button-primary" disabled={formLoading || saving || plansLoading || plans.length === 0}>
            {saving ? 'Saving…' : editingTenantId ? 'Save changes' : <><Icon name="plus" /> Create tenant</>}
          </button>
        </div>
      </form>
    </section>
  </>;
}
