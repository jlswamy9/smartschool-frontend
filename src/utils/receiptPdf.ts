const pageWidth = 210;
const pageHeight = 297;
const pageMargin = 12;

export async function createReceiptPdf(receipt: HTMLElement): Promise<Blob> {
  const [canvasLibrary, pdfLibrary] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const html2canvas = canvasLibrary.default;
  const { jsPDF } = pdfLibrary;
  const receiptCanvas = await html2canvas(receipt, {
    backgroundColor: '#ffffff',
    scale: 2,
    useCORS: true,
  });
  if (!receiptCanvas.width || !receiptCanvas.height) {
    throw new Error('The receipt could not be rendered.');
  }

  const contentWidth = pageWidth - pageMargin * 2;
  const contentHeight = pageHeight - pageMargin * 2;
  const sliceHeight = Math.floor((contentHeight / contentWidth) * receiptCanvas.width);
  const pageCount = Math.ceil(receiptCanvas.height / sliceHeight);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const sourceY = pageIndex * sliceHeight;
    const sourceHeight = Math.min(sliceHeight, receiptCanvas.height - sourceY);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = receiptCanvas.width;
    pageCanvas.height = sourceHeight;
    const context = pageCanvas.getContext('2d');
    if (!context) throw new Error('The receipt PDF page could not be prepared.');
    context.drawImage(receiptCanvas, 0, sourceY, receiptCanvas.width, sourceHeight, 0, 0, receiptCanvas.width, sourceHeight);

    if (pageIndex > 0) pdf.addPage();
    const imageHeight = sourceHeight * contentWidth / receiptCanvas.width;
    pdf.addImage(pageCanvas.toDataURL('image/png'), 'PNG', pageMargin, pageMargin, contentWidth, imageHeight);
  }

  return pdf.output('blob');
}
