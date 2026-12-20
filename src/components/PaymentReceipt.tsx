import React, { useRef, useState } from 'react';
import Icon from './Icon';
import { FeeStructure, Payment, Student } from '../types';
import { money } from '../utils/display';
import { createReceiptPdf } from '../utils/receiptPdf';

function getWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    const internationalNumber = digits.slice(2);
    return internationalNumber.length >= 8 && internationalNumber.length <= 15 ? internationalNumber : '';
  }
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits.length >= 11 && digits.length <= 15 ? digits : '';
}

type Props = {
  tenantName: string;
  tenantAddress: string;
  payment: Payment;
  student?: Student;
  cycle?: string;
  components: FeeStructure['components'];
  amountInWords: string;
  logoUrl?: string;
  signatureUrl?: string;
  canAdjust?: boolean;
  onAdjust?: () => void;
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
  logoUrl,
  signatureUrl,
  canAdjust = false,
  onAdjust,
  onClose,
  onPrint,
}: Props) {
  const receiptRef = useRef<HTMLElement>(null);
  const [pdfAction, setPdfAction] = useState<'download' | 'share' | null>(null);
  const [shareError, setShareError] = useState('');
  const feeTotal = components.reduce((total, component) => total + component.amount, 0);
  const whatsappPhone = getWhatsAppPhone(student?.parentPhone || '');
  const createReceiptFile = async () => {
    if (!receiptRef.current) throw new Error('The receipt is not ready to export.');
    const receiptPdf = await createReceiptPdf(receiptRef.current);
    if (!receiptPdf.size) throw new Error('The generated receipt PDF is empty.');
    const safeReceiptNo = payment.receiptNo.replace(/[^a-zA-Z0-9._-]/g, '_') || payment.id || 'fee-receipt';
    return new File([receiptPdf], `${safeReceiptNo}.pdf`, { type: 'application/pdf' });
  };
  const downloadReceiptPdf = async () => {
    setPdfAction('download');
    setShareError('');
    try {
      const file = await createReceiptFile();
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setShareError(error instanceof Error ? `Unable to download the receipt PDF: ${error.message}` : 'Unable to download the receipt PDF.');
    } finally {
      setPdfAction(null);
    }
  };
  const shareReceiptPdf = async () => {
    if (!whatsappPhone) return;
    setPdfAction('share');
    setShareError('');
    try {
      const file = await createReceiptFile();
      if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || !navigator.canShare({ files: [file] })) {
        setShareError('This browser cannot share PDF attachments. Download the receipt and attach it in WhatsApp manually.');
        return;
      }
      await navigator.share({
        files: [file],
        title: `Fee receipt ${payment.receiptNo}`,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setShareError(error instanceof Error ? `Unable to share the receipt PDF: ${error.message}` : 'Unable to share the receipt PDF.');
    } finally {
      setPdfAction(null);
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section className="modal receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
      <div className="receipt-toolbar">
        <span>Payment receipt</span>
        <div>
          <button type="button" className="button button-secondary" disabled={pdfAction !== null} onClick={downloadReceiptPdf}><Icon name="download" /> {pdfAction === 'download' ? 'Preparing PDF…' : 'Download PDF'}</button>
          {canAdjust && onAdjust && <button type="button" className="button button-secondary" onClick={onAdjust}>Adjust amount</button>}
          <button type="button" className="button button-secondary" onClick={onPrint}><Icon name="printer" /> Print</button>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
      </div>
      <article ref={receiptRef} className="receipt-paper">
        <header className="receipt-letterhead">
          <div className="receipt-tenant-mark">{logoUrl ? <img src={logoUrl} alt={`${tenantName || 'School'} logo`} /> : (tenantName || 'S').charAt(0).toUpperCase()}</div>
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
        <footer className="receipt-bottom"><span>Thank you for your payment.</span><div>{signatureUrl ? <img className="receipt-signature" src={signatureUrl} alt="" /> : <i />}Authorized signature</div></footer>
      </article>
      <div className="modal-footer">
        <button type="button" className="button button-secondary" onClick={onClose}>Close</button>
        <button type="button" className="button button-whatsapp" disabled={!whatsappPhone || pdfAction !== null} aria-busy={pdfAction === 'share'} title="Share the receipt PDF, then choose WhatsApp and the parent chat" onClick={shareReceiptPdf}>{pdfAction === 'share' ? 'Preparing PDF…' : 'Share receipt PDF'}</button>
        <button type="button" className="button button-primary" onClick={onPrint}><Icon name="printer" /> Print receipt</button>
      </div>
      {!whatsappPhone && <p className="receipt-share-hint">Add a valid parent mobile number to enable WhatsApp sharing.</p>}
      {whatsappPhone && <p className="receipt-share-hint">To attach the PDF, choose WhatsApp in the share menu, then select {student?.parentName || 'the parent'} (+{whatsappPhone}).</p>}
      {shareError && <p className="receipt-share-error" role="alert">{shareError}</p>}
    </section>
  </div>;
}
