import { jsPDF } from 'jspdf';
import { Order } from '../types/foliar';
import { formatDateShort, formatUGX, getOrderMetrics } from './format';

const LOGO_SRC = '/assets/aistudio/LOGO_84698c1b.png';

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getReceiptRefCode(order: Order): string {
  const digest = hashString(`${order.id}|${order.orderNumber}|${order.total}`)
    .toString(16)
    .toUpperCase()
    .padStart(8, '0')
    .slice(0, 6);
  return `${order.orderNumber} · KLA · ${digest}`;
}

export interface BarcodeBar {
  x: number;
  width: number;
}

export function generateBarcodeBars(seed: string, totalWidth = 300): BarcodeBar[] {
  let state = hashString(seed) || 1337;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  const bars: BarcodeBar[] = [];
  let cursor = 0;
  // Crisp outer guard bars
  bars.push({ x: cursor, width: 2.2 });
  cursor += 5;
  bars.push({ x: cursor, width: 1.4 });
  cursor += 4.5;

  const endGuardStart = totalWidth - 11;
  while (cursor < endGuardStart - 6) {
    const r = next();
    const barW = r > 0.78 ? 4.4 : r > 0.45 ? 2.6 : 1.5;
    const gapR = next();
    const gapW = gapR > 0.88 ? 8.5 : gapR > 0.5 ? 4.2 : 2.6;
    if (cursor + barW > endGuardStart) break;
    bars.push({ x: Number(cursor.toFixed(2)), width: barW });
    cursor += barW + gapW;
  }

  bars.push({ x: totalWidth - 8.5, width: 1.6 });
  bars.push({ x: totalWidth - 4.2, width: 2.4 });
  return bars;
}

export function formatOrderTime(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function getLocationLabel(order: Order): string {
  if (order.customerLocation.trim()) return order.customerLocation.trim();
  if (order.deliveryMode === 'pickup') return 'Workshop Pickup';
  if (order.deliveryMode === 'upcountry') return 'Upcountry Delivery';
  return 'Kampala';
}

function getDeliverySummary(order: Order): string {
  if (order.deliveryMode === 'pickup') return 'Pickup (FREE)';
  if (order.freeDeliveryApplied) return 'FREE (500k+)';
  return formatUGX(order.deliveryFee);
}

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function loadImageFast(src: string, timeoutMs = 1200): Promise<HTMLImageElement | null> {
  if (src === LOGO_SRC && cachedLogoPromise) {
    return cachedLogoPromise;
  }

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const done = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };

    const timer = window.setTimeout(() => done(null), timeoutMs);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

  if (src === LOGO_SRC) {
    cachedLogoPromise = promise;
    // Allow retry later only if the image failed completely
    promise.then((img) => {
      if (!img) cachedLogoPromise = null;
    });
  }

  return promise;
}

export function preloadReceiptLogo(): void {
  void loadImageFast(LOGO_SRC);
}

async function waitForFontsBriefly(timeoutMs = 250): Promise<void> {
  if (!document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

async function renderReceiptTicketCanvas(
  order: Order,
  scale = 2
): Promise<{ canvas: HTMLCanvasElement; logicalW: number; logicalH: number }> {
  const [, logoImg] = await Promise.all([
    waitForFontsBriefly(250),
    loadImageFast(LOGO_SRC, 1200),
  ]);

  const { paidAmount, balanceDue, paymentStatus } = getOrderMetrics(order);
  const refCode = getReceiptRefCode(order);

  const framePad = 38;
  const ticketW = 396;
  const canvasW = ticketW + framePad * 2;
  const innerX = framePad + 28;
  const innerW = ticketW - 56;
  const leftEdge = framePad;
  const rightEdge = framePad + ticketW;

  const itemRowH = 42;
  const itemsBlockH = Math.max(1, order.items.length) * itemRowH + 14;
  const discountH = order.discount > 0 ? 24 : 0;
  const notesH = order.notes?.trim() ? 32 : 0;
  const ticketH =
    18 + // top pad
    124 + // logo box
    20 + // gap
    30 + // title
    20 + // subtitle
    46 + // perf divider 1
    118 + // 2x2 meta grid
    18 + // divider
    24 + // items heading
    itemsBlockH +
    14 + // divider
    150 + // totals
    discountH +
    notesH +
    46 + // perf divider 2
    26 + // ref code
    56 + // barcode
    30; // bottom pad

  const canvasH = ticketH + framePad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas');
  }

  ctx.scale(scale, scale);

  // Soft studio cool-gray backdrop matching ticket reference
  ctx.fillStyle = '#E5E7EC';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Drop shadow behind white ticket
  ctx.save();
  ctx.shadowColor = 'rgba(17, 17, 20, 0.10)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#FFFFFF';
  traceRoundedRect(ctx, leftEdge, framePad, ticketW, ticketH, 32);
  ctx.fill();
  ctx.restore();

  // Compute perforation Y positions up front
  const perf1Y = framePad + 18 + 124 + 20 + 30 + 20 + 23;
  const perf2Y = canvasH - framePad - 30 - 56 - 26 - 23;

  // Clip ticket surface for clean inner drawing
  ctx.save();
  traceRoundedRect(ctx, leftEdge, framePad, ticketW, ticketH, 32);
  ctx.clip();

  let y = framePad + 18;

  // Top bordered logo box
  const logoBoxX = framePad + 18;
  const logoBoxW = ticketW - 36;
  const logoBoxH = 124;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#DCDEE4';
  ctx.lineWidth = 1.5;
  traceRoundedRect(ctx, logoBoxX, y, logoBoxW, logoBoxH, 22);
  ctx.fill();
  ctx.stroke();

  if (logoImg) {
    ctx.save();
    traceRoundedRect(ctx, logoBoxX + 14, y + 10, logoBoxW - 28, logoBoxH - 20, 12);
    ctx.clip();
    const targetW = logoBoxW - 76;
    const drawH = (logoImg.height / logoImg.width) * targetW;
    ctx.drawImage(
      logoImg,
      leftEdge + (ticketW - targetW) / 2,
      y + (logoBoxH - drawH) / 2,
      targetW,
      drawH
    );
    ctx.restore();
  } else {
    ctx.fillStyle = '#111114';
    ctx.font = '700 32px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Foliar', leftEdge + ticketW / 2, y + logoBoxH / 2);
  }

  y += logoBoxH + 22;

  // Centered bold title & subtitle
  ctx.fillStyle = '#111114';
  ctx.font = '700 21px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(truncateText(ctx, order.customerName, innerW), leftEdge + ticketW / 2, y);
  y += 28;

  ctx.fillStyle = '#8A909B';
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Custom Framed Canvas · Wood Frame Included', leftEdge + ticketW / 2, y);

  // Move below perforation 1
  y = perf1Y + 26;

  // 2-column metadata grid
  const drawMetaCell = (
    label: string,
    value: string,
    xPos: number,
    yPos: number,
    align: 'left' | 'right'
  ) => {
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#9096A2';
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(label, xPos, yPos);
    ctx.fillStyle = '#111114';
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, value, innerW * 0.48), xPos, yPos + 19);
  };

  drawMetaCell('Date', formatDateShort(order.createdAt), innerX, y, 'left');
  drawMetaCell('Order No.', order.orderNumber, innerX + innerW, y, 'right');
  y += 54;
  drawMetaCell('Location', getLocationLabel(order), innerX, y, 'left');
  drawMetaCell('Payment', paymentStatus, innerX + innerW, y, 'right');
  y += 56;

  // Hairline rule
  ctx.strokeStyle = '#ECEEF2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  y += 16;

  // Items heading
  const totalPcs = order.items.reduce((s, i) => s + i.quantity, 0);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9096A2';
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Frames (${totalPcs} pcs)`, innerX, y);
  y += 22;

  for (const item of order.items) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111114';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, `${item.label} × ${item.quantity}`, innerW * 0.62),
      innerX,
      y
    );

    ctx.fillStyle = '#9096A2';
    ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    const sub = `${item.orientation} · ${formatUGX(item.unitPrice)} ea`;
    ctx.fillText(truncateText(ctx, sub, innerW * 0.62), innerX, y + 17);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111114';
    ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(formatUGX(item.unitPrice * item.quantity), innerX + innerW, y);

    y += itemRowH;
  }

  y += 6;
  ctx.strokeStyle = '#ECEEF2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();
  y += 16;

  // Totals rows
  const drawSummaryRow = (
    label: string,
    value: string,
    options?: { bold?: boolean; color?: string }
  ) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = options?.bold ? '#111114' : '#7A818E';
    ctx.font = `${options?.bold ? 700 : 500} ${options?.bold ? 14 : 12.5}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(label, innerX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = options?.color ?? '#111114';
    ctx.font = `${options?.bold ? 700 : 600} ${options?.bold ? 15 : 12.5}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText(value, innerX + innerW, y);
    y += options?.bold ? 28 : 22;
  };

  drawSummaryRow('Subtotal', formatUGX(order.subtotal));
  if (order.discount > 0) {
    drawSummaryRow('Discount', `-${formatUGX(order.discount)}`);
  }
  drawSummaryRow('Delivery', getDeliverySummary(order), {
    color: order.freeDeliveryApplied || order.deliveryMode === 'pickup' ? '#007A5B' : '#111114',
  });
  y += 4;
  drawSummaryRow('Total', formatUGX(order.total), { bold: true });
  const methods =
    order.payments.length > 0
      ? ` (${Array.from(new Set(order.payments.map((p) => p.method))).join(', ')})`
      : '';
  drawSummaryRow(`Paid${methods.length < 18 ? methods : ''}`, formatUGX(paidAmount), {
    color: '#007A5B',
  });
  drawSummaryRow(
    'Balance Due',
    balanceDue > 0 ? formatUGX(balanceDue) : 'UGX 0 · Cleared',
    { color: balanceDue > 0 ? '#B37400' : '#007A5B', bold: balanceDue > 0 }
  );

  if (order.notes?.trim()) {
    y += 6;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7A818E';
    ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, `Note: ${order.notes.trim()}`, innerW), innerX, y);
  }

  // Bottom stub: reference code + barcode
  const refY = perf2Y + 28;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9096A2';
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(refCode, leftEdge + ticketW / 2, refY);

  const barcodeY = refY + 24;
  const barcodeH = 52;
  const bars = generateBarcodeBars(`${order.id}-${order.orderNumber}`, innerW);
  ctx.fillStyle = '#0D0D10';
  for (const bar of bars) {
    ctx.fillRect(innerX + bar.x, barcodeY, bar.width, barcodeH);
  }

  ctx.restore();

  // Dashed perforation lines & side punch-out notches matching backdrop
  const drawPerforation = (lineY: number) => {
    ctx.save();
    ctx.strokeStyle = '#6B7485';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(leftEdge + 26, lineY);
    ctx.lineTo(rightEdge - 26, lineY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#E5E7EC';
    ctx.beginPath();
    ctx.arc(leftEdge, lineY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rightEdge, lineY, 14, 0, Math.PI * 2);
    ctx.fill();
  };

  drawPerforation(perf1Y);
  drawPerforation(perf2Y);

  return { canvas, logicalW: canvasW, logicalH: canvasH };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportReceiptTicketPng(order: Order): Promise<void> {
  const { canvas } = await renderReceiptTicketCanvas(order, 2);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('Unable to generate receipt image');
  triggerBlobDownload(blob, `foliar-receipt-${order.orderNumber}.png`);
}

export async function buildReceiptTicketPdf(
  order: Order
): Promise<{ blob: Blob; filename: string; file: File }> {
  const { canvas, logicalW, logicalH } = await renderReceiptTicketCanvas(order, 2);
  // JPEG embeds directly into PDF without slow pure-JS PNG re-compression
  const imgData = canvas.toDataURL('image/jpeg', 0.94);

  // Convert logical pixels (96dpi) to exact millimeters for crisp single-page ticket PDF
  const pxToMm = 25.4 / 96;
  const pageW = Math.round(logicalW * pxToMm * 10) / 10;
  const pageH = Math.round(logicalH * pxToMm * 10) / 10;

  const pdf = new jsPDF({
    orientation: pageH >= pageW ? 'portrait' : 'landscape',
    unit: 'mm',
    format: [pageW, pageH],
    compress: true,
  });

  pdf.addImage(imgData, 'JPEG', 0, 0, pageW, pageH);
  pdf.setProperties({
    title: `Foliar Receipt ${order.orderNumber}`,
    subject: `Order receipt for ${order.customerName}`,
  });

  const blob = pdf.output('blob');
  const filename = `foliar-receipt-${order.orderNumber}.pdf`;
  const file = new File([blob], filename, { type: 'application/pdf' });
  return { blob, filename, file };
}

export async function downloadReceiptTicketPdf(order: Order): Promise<void> {
  const { blob, filename } = await buildReceiptTicketPdf(order);
  triggerBlobDownload(blob, filename);
}

export async function printReceiptTicketPdf(
  order: Order
): Promise<'printed' | 'downloaded'> {
  const { blob, filename } = await buildReceiptTicketPdf(order);
  triggerBlobDownload(blob, filename);

  // Open the browser print dialog directly on the styled @media print ticket
  // instead of waiting on a hidden PDF iframe that stalls in mobile/sandboxed viewers
  try {
    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        // PDF was already downloaded cleanly above
      }
    }, 80);
    return 'printed';
  } catch {
    return 'downloaded';
  }
}

export async function shareReceiptTicketPdf(
  order: Order
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { blob, filename, file } = await buildReceiptTicketPdf(order);

  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };

  if (typeof nav.share === 'function') {
    const shareData: ShareData = {
      title: `Foliar Receipt ${order.orderNumber}`,
      text: `Receipt ${order.orderNumber} for ${order.customerName} — ${formatUGX(order.total)}`,
      files: [file],
    };

    const supportsFiles = !nav.canShare || nav.canShare({ files: [file] });
    if (supportsFiles) {
      try {
        await nav.share(shareData);
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }
  }

  triggerBlobDownload(blob, filename);
  return 'downloaded';
}
