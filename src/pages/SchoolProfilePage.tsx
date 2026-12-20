import React, { FormEvent, useEffect, useState } from 'react';
import { api } from '../api';
import Icon from '../components/Icon';
import { ApiRecord } from '../types';

type Props = {
  onNotify: (message: string, success?: boolean) => void;
  onUpdated: (name: string, address: string) => void;
  logoUrl: string;
  signatureUrl: string;
  onBrandUpdate: (asset: 'logo' | 'signature') => Promise<string>;
};

type ProfileForm = {
  name: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  zipCode: string;
};

const emptyProfile: ProfileForm = {
  name: '',
  email: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  country: '',
  zipCode: '',
};

function readProfile(value: unknown): ApiRecord {
  let record = value && typeof value === 'object' && !Array.isArray(value) ? value as ApiRecord : {};
  for (let depth = 0; depth < 3; depth += 1) {
    const nested = record.data;
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) break;
    record = nested as ApiRecord;
  }
  return record;
}

function verifySquareImage(file: File): Promise<void> {
  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    return Promise.reject(new Error('Choose a PNG or JPEG image.'));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.width !== 100 || image.height !== 100) {
        reject(new Error('The image must be exactly 100 × 100 pixels.'));
        return;
      }
      resolve();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('The selected file is not a valid image.'));
    };
    image.src = url;
  });
}

export default function SchoolProfilePage({ onNotify, onUpdated, logoUrl, signatureUrl, onBrandUpdate }: Props) {
  const [form, setForm] = useState<ProfileForm>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'logo' | 'signature' | ''>('');

  useEffect(() => {
    let active = true;
    api.getSchoolProfile().then((value) => {
      if (!active) return;
      const record = readProfile(value);
      setForm({
        name: String(record.name || ''),
        email: String(record.email || ''),
        phone: String(record.phone || ''),
        addressLine1: String(record.address_line1 || ''),
        addressLine2: String(record.address_line2 || ''),
        city: String(record.city || ''),
        state: String(record.state || ''),
        country: String(record.country || ''),
        zipCode: String(record.zip_code || ''),
      });
    }).catch((error: unknown) => {
      if (active) onNotify(error instanceof Error ? error.message : 'Unable to load the school profile.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [onNotify]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      const result = await api.updateSchoolProfile({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address_line1: form.addressLine1.trim(),
        address_line2: form.addressLine2.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim(),
        zip_code: form.zipCode.trim(),
      });
      const record = readProfile(result);
      onUpdated(form.name.trim(), [
        form.addressLine1,
        form.addressLine2,
        form.city,
        form.state,
        form.zipCode,
        form.country,
      ].map((part) => part.trim()).filter(Boolean).join(', '));
      onNotify('School profile updated.', true);
      if (record.name) document.title = `${String(record.name)} | SmartSchool`;
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Unable to update the school profile.');
    } finally {
      setSaving(false);
    }
  };

  const upload = async (asset: 'logo' | 'signature', file?: File) => {
    if (!file) return;
    try {
      setUploading(asset);
      await verifySquareImage(file);
      await api.uploadSchoolAsset(asset, file);
      await onBrandUpdate(asset);
      onNotify(`${asset === 'logo' ? 'School logo' : 'Authorized signature'} uploaded.`, true);
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Unable to upload the image.');
    } finally {
      setUploading('');
    }
  };

  if (loading) return <section className="panel settings-loading">Loading school profile…</section>;

  return <>
    <div className="page-heading"><div><div className="eyebrow">SCHOOL ADMINISTRATION</div><h1>School profile</h1><p>Manage your school’s contact details and receipt branding.</p></div></div>
    <form className="panel school-profile-panel" onSubmit={save}>
      <div className="panel-heading"><div><h2>School details</h2><p>These details appear across your school workspace.</p></div></div>
      <div className="form-grid school-profile-fields">
        <label>School name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
        <label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
        <label>Phone<input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label>Address line 1<input value={form.addressLine1} onChange={(event) => setForm({ ...form, addressLine1: event.target.value })} /></label>
        <label>Address line 2<input value={form.addressLine2} onChange={(event) => setForm({ ...form, addressLine2: event.target.value })} /></label>
        <label>City<input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
        <label>State<input value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} /></label>
        <label>Country<input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} /></label>
        <label>ZIP code<input value={form.zipCode} onChange={(event) => setForm({ ...form, zipCode: event.target.value })} /></label>
      </div>
      <div className="school-brand-assets">
        <section><div className="brand-preview">{logoUrl ? <img src={logoUrl} alt="Current school logo" /> : <span>{form.name.charAt(0) || 'S'}</span>}</div><div><strong>School logo</strong><small>PNG or JPEG, exactly 100 × 100 pixels.</small><label className="button button-secondary asset-upload">{uploading === 'logo' ? 'Uploading…' : 'Choose logo'}<input type="file" accept="image/png,image/jpeg" disabled={Boolean(uploading)} onChange={(event) => { void upload('logo', event.target.files?.[0]); event.target.value = ''; }} /></label></div></section>
        <section><div className="brand-preview signature-preview">{signatureUrl ? <img src={signatureUrl} alt="Current authorized signature" /> : <Icon name="check" />}</div><div><strong>Authorized signature</strong><small>PNG or JPEG, exactly 100 × 100 pixels.</small><label className="button button-secondary asset-upload">{uploading === 'signature' ? 'Uploading…' : 'Choose signature'}<input type="file" accept="image/png,image/jpeg" disabled={Boolean(uploading)} onChange={(event) => { void upload('signature', event.target.files?.[0]); event.target.value = ''; }} /></label></div></section>
      </div>
      <div className="settings-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : <><Icon name="check" /> Save school profile</>}</button></div>
    </form>
  </>;
}
