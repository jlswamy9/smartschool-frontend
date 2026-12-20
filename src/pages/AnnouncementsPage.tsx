import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import Icon from '../components/Icon';
import { ApiRecord, ClassMaster } from '../types';

type Props = {
  classes: ClassMaster[];
  onNotify: (message: string, success?: boolean) => void;
};

function recordsFrom(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value as ApiRecord[];
  if (!value || typeof value !== 'object') return [];
  const record = value as ApiRecord;
  for (const key of ['announcements', 'items', 'content', 'data']) {
    if (Array.isArray(record[key])) return record[key] as ApiRecord[];
  }
  if (record.data && typeof record.data === 'object') return recordsFrom(record.data);
  return [];
}

export default function AnnouncementsPage({ classes, onNotify }: Props) {
  const [items, setItems] = useState<ApiRecord[]>([]);
  const [category, setCategory] = useState<'ALL' | 'CLASS'>('ALL');
  const [classId, setClassId] = useState('');
  const [message, setMessage] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState('');

  const loadAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      setItems(recordsFrom(await api.listAnnouncements({ page: 1, size: 20 })));
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => { void loadAnnouncements(); }, [loadAnnouncements]);
  useEffect(() => {
    if (category === 'CLASS' && !classes.some((classMaster) => classMaster.id === classId)) {
      setClassId(classes[0]?.id || '');
    }
  }, [category, classId, classes]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!message.trim() || (category === 'CLASS' && !classId)) {
      onNotify(category === 'CLASS' ? 'Select a class and enter an announcement.' : 'Enter an announcement message.');
      return;
    }
    if (scheduledAt && new Date(scheduledAt).getTime() <= Date.now()) {
      onNotify('Choose a future date and time for a scheduled announcement.');
      return;
    }
    try {
      setSending(true);
      const result = await api.createAnnouncement({
        category,
        ...(category === 'CLASS' ? { class_id: classId } : {}),
        message: message.trim(),
        ...(scheduledAt ? { scheduled_at: new Date(scheduledAt).toISOString() } : {}),
      });
      const record = result && typeof result === 'object' ? result as ApiRecord : {};
      if (record.announcement_id) {
        setItems((current) => [{ ...record, category, message: message.trim() }, ...current]);
      }
      setMessage('');
      setScheduledAt('');
      onNotify('Announcement queued for WhatsApp delivery to opted-in parents.', true);
      await loadAnnouncements();
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Unable to queue the announcement.');
    } finally {
      setSending(false);
    }
  };

  const refreshStatus = async (item: ApiRecord) => {
    const id = String(item.announcement_id || item.id || '');
    if (!id) {
      onNotify('This announcement has no status identifier.');
      return;
    }
    try {
      setRefreshing(id);
      const result = await api.getAnnouncement(id);
      const updated = result && typeof result === 'object' ? result as ApiRecord : {};
      setItems((current) => current.map((entry) => String(entry.announcement_id || entry.id) === id ? { ...entry, ...updated } : entry));
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Unable to refresh announcement status.');
    } finally {
      setRefreshing('');
    }
  };

  return <>
    <div className="page-heading"><div><div className="eyebrow">SCHOOL COMMUNICATIONS</div><h1>Announcements</h1><p>Send WhatsApp announcements to opted-in parents across the school or by class.</p></div></div>
    <div className="announcement-layout">
      <form className="panel announcement-compose" onSubmit={send}>
        <div className="panel-heading"><div><h2>New announcement</h2><p>Messages are sent only to parents who opted in to WhatsApp communication.</p></div></div>
        <label>Audience<select value={category} onChange={(event) => setCategory(event.target.value as 'ALL' | 'CLASS')}><option value="ALL">All classes</option><option value="CLASS">One class</option></select></label>
        {category === 'CLASS' && <label>Class<select value={classId} onChange={(event) => setClassId(event.target.value)} required><option value="">Select a class</option>{classes.map((classMaster) => <option key={classMaster.id} value={classMaster.id}>Class {classMaster.name}</option>)}</select></label>}
        <label>Message<textarea rows={6} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write a clear message for parents…" required /></label>
        {category === 'CLASS' && <label>Schedule for (optional)<input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} /><small>Leave blank to queue for immediate delivery.</small></label>}
        <div className="announcement-compose-footer"><span>{message.length}/1000 characters</span><button className="button button-primary" type="submit" disabled={sending || (category === 'CLASS' && !classes.length)}><Icon name="arrow" />{sending ? 'Queueing…' : scheduledAt ? 'Schedule announcement' : 'Send announcement'}</button></div>
      </form>
      <section className="panel announcement-history">
        <div className="panel-heading"><div><h2>Recent announcements</h2><p>Review queue and delivery status.</p></div><button className="icon-button" aria-label="Refresh announcements" disabled={loading} onClick={() => void loadAnnouncements()}><Icon name="calendar" /></button></div>
        {loading ? <p className="announcement-empty">Loading announcements…</p> : items.length ? items.map((item, index) => {
          const id = String(item.announcement_id || item.id || index);
          const state = String(item.status || item.delivery_status || 'QUEUED');
          return <article className="announcement-item" key={id}>
            <div className="announcement-item-top"><span className="class-tag">{String(item.category || 'ALL')}</span><span className={`announcement-status status-${state.toLowerCase()}`}>{state.replace(/_/g, ' ')}</span></div>
            <p>{String(item.message || 'Announcement content unavailable.')}</p>
            <div className="announcement-item-bottom"><small>{item.scheduled_at ? new Date(String(item.scheduled_at)).toLocaleString() : item.created_at ? new Date(String(item.created_at)).toLocaleString() : 'Recently queued'}</small><button className="row-action" disabled={(!item.announcement_id && !item.id) || refreshing === id} onClick={() => void refreshStatus(item)}>{refreshing === id ? 'Refreshing…' : 'Refresh status'}</button></div>
          </article>;
        }) : <p className="announcement-empty">No announcements yet. Your queued messages will appear here.</p>}
      </section>
    </div>
  </>;
}
