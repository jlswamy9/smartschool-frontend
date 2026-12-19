import React from 'react';
import Icon from './Icon';
import { FeeStructure, Payment, Student } from '../types';
import { money } from '../utils/display';

type Props = {
  tenantName: string;
  tenantAddress: string;
  payment: Payment;
  student?: Student;
  cycle?: string;
  components: FeeStructure['components'];
  amountInWords: string;
  onClose: () => void;
  onPrint: () => void;
};

export default function PaymentReceipt({
  tenantName,
  tenantAddress,
  payment,
  student,
  cycle,
  components,
  amountInWords,
  onClose,
  onPrint,
}: Props) {
  const feeTotal = components.reduce((total, component) => total + component.amount, 0);

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section className="modal receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
      <div className="receipt-toolbar">
        <span>Payment receipt</span>
        <div>
          <button type="button" className="button button-secondary" title="Choose Save as PDF in the print dialog" onClick={onPrint}><Icon name="download" /> Download PDF</button>
          <button type="button" className="button button-secondary" onClick={onPrint}><Icon name="printer" /> Print</button>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
      </div>
      <article className="receipt-paper">
        <header className="receipt-letterhead">
          <div className="receipt-tenant-mark">{(tenantName || 'S').charAt(0).toUpperCase()}</div>
          <div className="receipt-tenant-details">
            <h1>{tenantName || 'School'}</h1>
            <address>{tenantAddress || 'Address not provided'}</address>
          </div>
          <div className="receipt-heading">
            <span>FEE PAYMENT RECEIPT</span>
            <strong id="receipt-title">{payment.receiptNo}</strong>
          </div>
        </header>

        <section className="receipt-meta" aria-label="Payment details">
          <div><small>RECEIVED FROM</small><strong>{student ? `${student.firstName} ${student.lastName}` : 'Student'}</strong>
            {student && <span>{student.admissionNo}{student.className ? ` · Class ${student.className}` : ''}</span>}
          </div>
          <div><small>PAYMENT DATE</small><strong>{new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</strong></div>
          <div><small>PAYMENT METHOD</small><strong>{payment.mode}</strong>{payment.reference && <span>Ref: {payment.reference}</span>}</div>
        </section>

        <div className="receipt-cycle">{cycle ? `Fee cycle · ${cycle}` : 'Fee payment'}</div>
        <table className="receipt-items">
          <thead><tr><th scope="col">Fee component</th><th scope="col">Amount (INR)</th></tr></thead>
          <tbody>
            {components.length
              ? components.map((component, index) => <tr key={`${component.name}-${index}`}><td>{component.name}</td><td>{money(component.amount)}</td></tr>)
              : <tr><td colSpan={2} className="receipt-empty-components">Fee component details are unavailable.</td></tr>}
          </tbody>
          {components.length > 0 && <tfoot><tr><th scope="row">Total fees</th><td>{money(feeTotal)}</td></tr></tfoot>}
        </table>

        <div className="receipt-payment-total"><span>Amount received</span><strong>{money(payment.amount)}</strong></div>
        <div className="receipt-amount-words">Amount in words <strong>{amountInWords} rupees only</strong></div>
        <footer className="receipt-bottom"><span>Thank you for your payment.</span><div><i />Authorized signature</div></footer>
      </article>
      <div className="modal-footer">
        <button type="button" className="button button-secondary" onClick={onClose}>Close</button>
        <button type="button" className="button button-primary" onClick={onPrint}><Icon name="printer" /> Print receipt</button>
      </div>
    </section>
  </div>;
}
