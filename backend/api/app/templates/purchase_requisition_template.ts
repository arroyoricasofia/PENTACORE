import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import type PurchaseRequisition from '#models/purchase_requisition'

let cachedLogoDataUri: string | null = null

function getLogoDataUri(): string {
  if (cachedLogoDataUri !== null) return cachedLogoDataUri

  const logoPath = 'frontend/apps/store/public/pentacore-icon-blue-3x.png'
  const candidates = [
    join(process.cwd(), logoPath),
    join(process.cwd(), '..', logoPath),
    join(process.cwd(), '..', '..', logoPath),
    join(process.cwd(), '..', '..', '..', logoPath),
  ]

  const resolvedPath = candidates.find((candidate) => existsSync(candidate))
  cachedLogoDataUri = resolvedPath
    ? `data:image/png;base64,${readFileSync(resolvedPath).toString('base64')}`
    : ''

  return cachedLogoDataUri
}

export function generatePurchaseRequisitionHtml(requisition: PurchaseRequisition): string {
  const logoDataUri = getLogoDataUri()
  const dateCreated = requisition.createdAt
    ? requisition.createdAt.toFormat('d-MMM-yy').toUpperCase()
    : ''
  const dateToday = DateTime.now().toFormat('d-MMM-yy').toUpperCase()

  const itemsHtml = requisition.items
    .map(
      (item, idx) => `
    <tr${idx % 2 === 1 ? ' class="row-alt"' : ''}>
      <td class="td-qty">${item.amount}</td>
      <td class="td-unit">${item.variation?.product?.measurement || 'pcs'}</td>
      <td class="td-sku">${item.variation?.sku || 'N/A'}</td>
      <td>${item.variation?.product?.name || 'Unknown Product'} — ${item.variation?.name || 'Unknown Variant'}</td>
    </tr>
  `
    )
    .join('')

  const itemCount = requisition.items.length
  const emptyRowsCount = Math.max(0, 10 - itemCount)
  const emptyRowsHtml = Array.from({ length: emptyRowsCount })
    .map(
      (_, idx) => `
    <tr${(itemCount + idx) % 2 === 1 ? ' class="row-alt"' : ''}>
      <td class="td-qty">&nbsp;</td>
      <td class="td-unit">&nbsp;</td>
      <td class="td-sku">&nbsp;</td>
      <td>&nbsp;</td>
    </tr>
  `
    )
    .join('')

  const totalUnits = requisition.items.reduce((sum, item) => sum + (item.amount ?? 0), 0)

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <style>
        :root {
          --brand: #0b4f9e;
          --brand-dark: #06315f;
          --ink: #1a1a1a;
          --line: #000;
          --muted: #555;
          --stripe: #f4f7fb;
          --note-bg: #eaf1fb;
        }

        @page {
          size: landscape;
          margin: 15mm;
        }
        * { box-sizing: border-box; }
        body {
          font-family: Arial, sans-serif;
          font-size: 13px;
          margin: 0;
          padding: 0;
          color: var(--ink);
        }
        .header {
          display: flex;
          align-items: center;
          gap: 16px;
          border-bottom: 3px solid var(--brand);
          padding-bottom: 10px;
          margin-bottom: 16px;
        }
        .header .logo {
          width: 64px;
          height: 64px;
          object-fit: contain;
          flex-shrink: 0;
        }
        .header-text {
          flex: 1;
        }
        .header-text h1 {
          margin: 0;
          font-size: 22px;
          font-weight: bold;
          color: var(--brand-dark);
          letter-spacing: 0.5px;
          line-height: 1.1;
        }
        .header-text .tagline {
          font-size: 10px;
          color: var(--muted);x
          letter-spacing: 0.5px;
          margin-top: 2px;
        }
        .header-badge {
          text-align: right;
          flex-shrink: 0;
        }
        .header-badge .doc-type {
          display: inline-block;
          background: var(--brand);
          color: #fff;
          font-size: 13px;
          font-weight: bold;
          letter-spacing: 2px;
          padding: 4px 14px;
          border-radius: 3px;
        }
        .info-section {
          display: flex;
          justify-content: space-between;
          margin-bottom: 14px;
          line-height: 1.6;
          padding-bottom: 10px;
          border-bottom: 1px solid #d7d7d7;
        }
        .info-left {
          width: 50%;
        }
        .info-right {
          width: 50%;
          text-align: right;
        }
        .text-red {
          color: var(--brand-dark);
        }
        .font-bold {
          font-weight: bold;
        }
        .info-date {
          font-size: 11px;
          color: var(--muted);
          margin-bottom: 2px;
        }
        .po-number {
          font-size: 15px;
          font-weight: bold;
          color: var(--brand-dark);
        }
        .system-tag {
          font-size: 10px;
          color: var(--muted);
          margin-top: 6px;
        }
        .note-section {
          margin-bottom: 16px;
          padding: 10px 14px;
          border: 1px solid var(--brand);
          border-left: 4px solid var(--brand);
          border-radius: 3px;
          background-color: var(--note-bg);
          font-size: 12px;
          line-height: 1.5;
        }
        .note-label {
          font-weight: bold;
          margin-bottom: 4px;
          color: var(--brand-dark);
          text-transform: uppercase;
          font-size: 10px;
          letter-spacing: 0.5px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }
        th, td {
          border: 1px solid var(--line);
          padding: 6px 8px;
          text-align: left;
        }
        th {
          font-weight: bold;
          text-align: center;
          background-color: var(--brand);
          color: #fff;
          letter-spacing: 0.3px;
        }
        tr.row-alt td {
          background: var(--stripe);
        }
        .td-qty {
          width: 80px;
          text-align: center;
          font-weight: bold;
        }
        .td-unit {
          width: 80px;
          text-align: center;
          font-weight: bold;
        }
        .td-sku {
          width: 160px;
          font-size: 11px;
          font-weight: bold;
        }
        .totals-row td {
          font-weight: bold;
          border-top: 2px solid var(--brand);
          background: var(--stripe);
        }
        .footer {
          display: flex;
          justify-content: space-between;
          margin-top: 30px;
          text-align: center;
        }
        .signature-block {
          width: 30%;
          break-inside: avoid;
        }
        .signature-name {
          font-weight: bold;
          margin-bottom: 8px;
          min-height: 20px;
          text-transform: uppercase;
          border-bottom: 1px solid var(--line);
          padding-bottom: 6px;
        }
        .signature-title {
          font-weight: bold;
          font-size: 11px;
          color: var(--muted);
          margin-top: 4px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        ${logoDataUri ? `<img class="logo" src="${logoDataUri}" alt="Pentacore">` : ''}
        <div class="header-text">
          <h1>PENTACORE</h1>
          <div class="tagline">Supplies Construction Corporation</div>
        </div>
        <div class="header-badge">
          <span class="doc-type">PURCHASE ORDER</span>
        </div>
      </div>

      <div class="info-section">
        <div class="info-left">
           <div class="info-date">${dateCreated}</div>
           <div><strong style="font-size: 14px;">PENTACORE</strong></div>
        </div>
        <div class="info-right">
           <div class="info-date">${dateToday}</div>
           <div class="po-number">PO# ${requisition.name || 'N/A'}</div>
           <div class="system-tag">Pentacore System</div>
        </div>
      </div>

      ${
        requisition.note
          ? `
      <div class="note-section">
        <div class="note-label">Note</div>
        <div>${requisition.note}</div>
      </div>
      `
          : ''
      }

      <table>
        <thead>
          <tr>
            <th class="td-qty">QTY</th>
            <th class="td-unit">UNIT</th>
            <th class="td-sku">SKU</th>
            <th>DESCRIPTION</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          ${emptyRowsHtml}
          <tr class="totals-row">
            <td class="td-qty">${totalUnits}</td>
            <td class="td-unit"></td>
            <td class="td-sku"></td>
            <td>TOTAL</td>
          </tr>
        </tbody>
      </table>

    </body>
    </html>
  `
}
