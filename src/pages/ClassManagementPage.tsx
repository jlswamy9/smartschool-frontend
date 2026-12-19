import React, { FormEventHandler } from 'react';
import Icon from '../components/Icon';
import { ClassMaster } from '../types';

type Props = {
  classes: ClassMaster[];
  className: string;
  editingClass: ClassMaster | null;
  saving: boolean;
  deleteTarget: ClassMaster | null;
  deleting: boolean;
  onNameChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onEdit: (classMaster: ClassMaster) => void;
  onRequestDelete: (classMaster: ClassMaster) => void;
  onCancelEdit: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

export default function ClassManagementPage({
  classes,
  className,
  editingClass,
  saving,
  deleteTarget,
  deleting,
  onNameChange,
  onSubmit,
  onEdit,
  onRequestDelete,
  onCancelEdit,
  onCancelDelete,
  onConfirmDelete,
}: Props) {
  return <>
    <div className="page-heading heading-with-action">
      <div><div className="eyebrow">SCHOOL SETUP</div><h1>Class masters</h1><p>Create and manage classes used by student admissions and fee structures.</p></div>
    </div>
    <section className="class-master-grid">
      <section className="panel class-master-list">
        <div className="panel-heading"><div><h2>School classes</h2><p>{classes.length} classes</p></div></div>
        {classes.length === 0 && <p className="class-master-empty">No classes yet. Create a class to use it in student admissions.</p>}
        {classes.map((classMaster) => <div className="class-master-row" key={classMaster.id}>
          <div><strong>{classMaster.name}</strong><small>Class ID: {classMaster.id}</small></div>
          <div className="class-master-actions">
            <button type="button" className="button button-secondary" aria-label={`Edit ${classMaster.name}`} onClick={() => onEdit(classMaster)}>Edit</button>
            <button type="button" className="button button-danger" aria-label={`Delete ${classMaster.name}`} onClick={() => onRequestDelete(classMaster)}>Delete</button>
          </div>
        </div>)}
      </section>
      <form className="panel class-master-form" onSubmit={onSubmit}>
        <div className="panel-heading"><div><h2>{editingClass ? 'Edit class' : 'Create a class'}</h2><p>{editingClass ? 'Update the class name.' : 'Add a class master for this school.'}</p></div></div>
        <label>Class name<input value={className} onChange={(event) => onNameChange(event.target.value)} placeholder="e.g. Grade 1" required /></label>
        <div className="class-master-form-actions">
          {editingClass && <button type="button" className="button button-secondary" onClick={onCancelEdit}>Cancel edit</button>}
          <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : editingClass ? 'Save changes' : <><Icon name="plus" /> Create class</>}</button>
        </div>
      </form>
    </section>
    {deleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) onCancelDelete(); }}>
      <section className="modal tenant-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="class-delete-title">
        <div className="modal-heading"><div><span className="eyebrow">SCHOOL SETUP</span><h2 id="class-delete-title">Delete class?</h2><p>This deletes {deleteTarget.name}. Classes used by students or fee structures cannot be deleted.</p></div></div>
        <div className="tenant-confirm-actions">
          <button type="button" className="button button-secondary" disabled={deleting} onClick={onCancelDelete}>Cancel</button>
          <button type="button" className="button button-danger" disabled={deleting} onClick={onConfirmDelete}>{deleting ? 'Deleting…' : 'Delete class'}</button>
        </div>
      </section>
    </div>}
  </>;
}
