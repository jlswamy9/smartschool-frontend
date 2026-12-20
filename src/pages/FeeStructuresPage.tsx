import React from 'react';
import Icon from '../components/Icon';
import { ClassMaster, FeeStructure } from '../types';
import { money } from '../utils/display';

type Props = {
  classes: ClassMaster[];
  structures: FeeStructure[];
  onAddStructure: () => void;
  onEditStructure: (structure: FeeStructure) => void;
  onViewClassDues: (className: string) => void;
};

export default function FeeStructuresPage({ classes, structures, onAddStructure, onEditStructure, onViewClassDues }: Props) {
  const canManageStructures = classes.some((classMaster) => Boolean(classMaster.id));
  return <>
    <div className="page-heading heading-with-action"><div><div className="eyebrow">FEES & BILLING</div><h1>Fee structures</h1><p>Map fee components to a class master and billing cycle.</p></div><button className="button button-primary" disabled={!canManageStructures} onClick={onAddStructure}><Icon name="plus" /> Add fee structure</button></div>
    {!canManageStructures && <div className="panel class-master-empty">Ask a school admin to create class masters before setting up fee structures.</div>}
    <div className="section-intro"><span className="section-intro-icon"><Icon name="wallet" /></span><span><strong>{structures.length} active structures</strong><small>Effective for the 2025–26 academic year</small></span><span className="year-pill">2025–26 <Icon name="chevron" /></span></div>
    <div className="structure-grid">
      {structures.map((structure) => <article className="panel structure-card" key={structure.id}>
        <div className="structure-top"><div className="class-tag">{structure.studentId ? 'INDIVIDUAL STUDENT' : `CLASS ${structure.className}`}</div><button className="icon-button" aria-label={`Edit fee structure for ${structure.studentId ? 'student' : `class ${structure.className}`}`} onClick={() => onEditStructure(structure)}><Icon name="more" /></button></div>
        <h2>{structure.studentId ? `${structure.studentName || `Student ${structure.studentId}`} fees` : `Class ${structure.className} fees`}</h2>
        <p>{structure.cycle} billing · Effective {new Date(`${structure.effectiveFrom}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p>
        <div className="structure-components">{structure.components.map((component) => <div key={component.name}><span>{component.name}</span><strong>{money(component.amount)}</strong></div>)}</div>
        <div className="structure-total"><span>Total per {structure.cycle.toLowerCase().replace(/ly$/, '')}</span><strong>{money(structure.components.reduce((sum, component) => sum + component.amount, 0))}</strong></div>
        <button className="button button-secondary button-full" onClick={() => onViewClassDues(structure.className)}>View class dues <Icon name="arrow" /></button>
      </article>)}
      <button className="add-structure-card" disabled={!canManageStructures} onClick={onAddStructure}><span><Icon name="plus" /></span><strong>Create a fee structure</strong><small>Add billing components for another class</small></button>
    </div>
  </>;
}
