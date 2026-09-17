import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import type CustomerOrder from '#models/customer_order'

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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function generateQuotationHtml(
  order: CustomerOrder,
  salesManagerName?: string,
  isNewCustomer?: boolean
): string {
  const customer = order.customer
  const profile = customer?.customerProfile
  const logoDataUri = getLogoDataUri()

  const companyName = profile?.companyName?.toUpperCase() || ''
  const clientName = customer
    ? `${customer.firstName} ${customer.lastName}`.trim().toUpperCase()
    : 'GUEST CUSTOMER'
  const phone = order.customerPhone || ''
  const address = order.shippingAddress || ''
  const dateStr = order.createdAt
    ? DateTime.fromISO(order.createdAt.toString()).toFormat('dd-MMM-yy').toUpperCase()
    : DateTime.now().toFormat('dd-MMM-yy').toUpperCase()

  const trackingId = order.trackingId || `ORD-${String(order.trackingIdNumber).padStart(6, '0')}`
  const salesManagerDisplay = salesManagerName ? escapeHtml(salesManagerName.toUpperCase()) : ''
  const newBadgeHtml = isNewCustomer ? '<span class="new-badge">NEW</span>' : ''

  const subtotal = Number.parseFloat(order.subtotal || '0')
  const discountTotal = Number.parseFloat(order.discountTotal || '0')
  const total = Number.parseFloat(order.totalAmount || '0')
  const shippingAmount = Number.parseFloat(order.shippingAmount || '0')
  // VAT is embedded in the price (VAT inclusive)
  const vatAmount = order.vatAmount ? Number.parseFloat(order.vatAmount) : (total / 1.12) * 0.12

  const fmt = (val: number) =>
    val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const items = order.items || []

  const MIN_ROWS = 15

  let itemRowsHtml = items
    .map((item, idx) => {
      const name = (item as any).variation?.product?.name || (item as any).variation?.name || 'N/A'
      const measurement = (item as any).variation?.product?.measurement || 'pcs'
      const qty = item.quantity || 0
      const unitPrice = Number.parseFloat((item as any).unitPrice || '0')
      const discountItem = Number.parseFloat((item as any).discountTotal || '0')
      const lineTotal = Number.parseFloat((item as any).totalAmount || '0')
      const rowClass = idx % 2 === 1 ? ' class="row-alt"' : ''

      return `
      <tr${rowClass}>
        <td class="cell-center">${qty}</td>
        <td class="cell-center">${measurement}</td>
        <td>${name}</td>
        <td class="cell-right">${fmt(unitPrice)}</td>
        <td class="cell-center"></td>
        <td class="cell-right">${discountItem > 0 ? fmt(discountItem) : '-'}</td>
        <td class="cell-right">${fmt(lineTotal)}</td>
      </tr>`
    })
    .join('')

  const listLength = items.length
  const emptyCount = Math.max(0, MIN_ROWS - listLength)
  const emptyRowsHtml = Array.from({ length: emptyCount })
    .map((_, idx) => {
      const rowClass = (listLength + idx) % 2 === 1 ? ' class="row-alt"' : ''
      return `
      <tr${rowClass}>
        <td class="cell-center"></td>
        <td class="cell-center"></td>
        <td></td>
        <td class="cell-right">-</td>
        <td class="cell-center"></td>
        <td class="cell-right"></td>
        <td class="cell-right"></td>
      </tr>`
    })
    .join('')

  return `<!DOCTYPE html>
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
    }

    @page {
      size: A4 portrait;
      margin: 12mm 15mm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Arial, sans-serif;
      font-size: 10px;
      color: var(--ink);
      line-height: 1.35;
    }

    .header {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 2.5px solid var(--brand);
      padding-bottom: 8px;
      margin-bottom: 8px;
    }
    .logo {
      width: 56px;
      height: 56px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .header-text { flex: 1; }
    .header-text h1 {
      font-size: 19px;
      font-weight: bold;
      letter-spacing: 0.5px;
      color: var(--brand-dark);
      line-height: 1.1;
    }
    .header-text .tagline {
      font-size: 9px;
      color: var(--muted);
      letter-spacing: 0.5px;
      margin-top: 1px;
    }
    .header-badge {
      text-align: right;
      flex-shrink: 0;
    }
    .header-badge .doc-type {
      display: inline-block;
      background: var(--brand);
      color: #fff;
      font-size: 11px;
      font-weight: bold;
      letter-spacing: 2px;
      padding: 3px 10px;
      border-radius: 3px;
    }
    .header-badge .tracking {
      font-size: 10px;
      font-weight: bold;
      color: var(--ink);
      margin-top: 4px;
    }

    .info-section {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      line-height: 1.6;
      padding: 6px 0;
      border-bottom: 1px solid #d7d7d7;
    }
    .info-left { width: 65%; }
    .info-right { width: 35%; text-align: right; }
    .text-red { color: red; }
    .font-bold { font-weight: bold; }
    .info-date {
      display: inline-block;
      font-size: 9px;
      color: var(--muted);
      margin-bottom: 2px;
    }
    .new-badge {
      color: var(--brand);
      font-weight: bold;
      display: inline-block;
      margin-right: 6px;
      font-size: 9px;
      border: 1px solid var(--brand);
      border-radius: 2px;
      padding: 0 3px;
    }
    .client-name {
      font-size: 12px;
      font-weight: bold;
    }
    .info-right .sales-manager {
      font-size: 9px;
      color: var(--muted);
      margin-top: 4px;
    }
    .info-right .sales-manager-name {
      font-size: 11px;
      font-weight: bold;
      color: var(--brand-dark);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 4px;
      font-size: 9.5px;
    }
    th, td {
      border: 1px solid var(--line);
      padding: 3px 5px;
    }
    th {
      font-weight: bold;
      text-align: center;
      background: var(--brand);
      color: #fff;
      font-size: 9px;
      letter-spacing: 0.3px;
    }
    tr.row-alt td { background: var(--stripe); }
    .cell-center { text-align: center; }
    .cell-right  { text-align: right; }
    .col-qty   { width: 38px; }
    .col-unit  { width: 42px; }
    .col-desc  { width: auto; }
    .col-price { width: 70px; }
    .col-less  { width: 38px; }
    .col-disc  { width: 70px; }
    .col-total { width: 70px; }

    .bottom-section {
      display: flex;
      gap: 10px;
      margin-top: 6px;
    }
    .remarks-side { flex: 1; font-size: 9px; }
    .totals-side { width: 260px; font-size: 9px; }
    .remarks-side p { margin-bottom: 3px; }
    .remarks-side .notice {
      color: var(--brand-dark);
      font-weight: bold;
      margin-bottom: 4px;
      background: #eaf1fb;
      padding: 3px 6px;
      border-radius: 2px;
    }
    .remarks-side .bank-detail { margin-left: 10px; }
    .remarks-side .highlight { color: var(--brand-dark); font-weight: bold; }

    .totals-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #d7d7d7;
      border-radius: 3px;
      overflow: hidden;
    }
    .totals-table td { padding: 3px 6px; border: none; border-bottom: 1px solid #e6e6e6; }
    .totals-table tr:last-child td { border-bottom: none; }
    .totals-table .label-cell { text-align: right; font-weight: bold; padding-right: 8px; color: var(--muted); }
    .totals-table .val-cell   { text-align: right; width: 80px; }
    .totals-table .grand { background: var(--brand); color: #fff; font-weight: bold; }
    .totals-table .grand.label-cell { color: #fff; }
    .totals-table .red-label { color: var(--brand-dark); font-weight: bold; }

    .terms-section {
      font-size: 8.5px;
      margin-top: 10px;
      line-height: 1.5;
      color: var(--muted);
    }
    .terms-section p { margin-bottom: 2px; }
    .terms-section p strong { color: var(--ink); }

    .footer {
      display: flex;
      justify-content: space-between;
      margin-top: 20px;
      text-align: center;
    }
    .sig-block { width: 30%; }
    .sig-name  { font-weight: bold; color: var(--brand-dark); min-height: 18px; margin-bottom: 2px; font-size: 10px; }
    .sig-label { font-weight: bold; font-size: 9px; border-top: 1px solid var(--line); padding-top: 2px; }
    .sig-blue  { color: var(--brand); }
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
      <span class="doc-type">QUOTATION</span>
      <div class="tracking">${trackingId}</div>
    </div>
  </div>

  <div class="info-section">
    <div class="info-left">
      <div class="info-date">${dateStr}</div>
      ${newBadgeHtml ? `<div>${newBadgeHtml}</div>` : ''}
      <div class="client-name">${clientName}</div>
      ${companyName ? `<div class="font-bold">${companyName}</div>` : ''}
      ${phone ? `<div>${phone}</div>` : ''}
      ${address ? `<div>${address}</div>` : ''}
    </div>
    <div class="info-right">
      ${
        salesManagerDisplay
          ? `<div class="sales-manager">SALES MANAGER:</div>
      <div class="sales-manager-name">${salesManagerDisplay}</div>`
          : ''
      }
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="col-qty">QTY</th>
        <th class="col-unit">UNIT</th>
        <th class="col-desc">DESCRIPTION</th>
        <th class="col-price">UNIT PRICE</th>
        <th class="col-less">LESS</th>
        <th class="col-disc">DISCOUNT PRICE</th>
        <th class="col-total">TOTAL</th>
      </tr>
    </thead>
    <tbody>
      ${itemRowsHtml}
      ${emptyRowsHtml}
    </tbody>
  </table>

  <div class="bottom-section">
    <div class="remarks-side">
      <p class="notice">PRICES ARE SUBJECT TO CHANGE WITHOUT PRIOR NOTICE</p>
      <p><strong>REMARKS :</strong></p>
      <p>CONFIRM Order All Payments should be deposited to this company Bank Account</p>
      <p>Quotation are valid for 3 DAYS only.</p>
      <p><strong>PAYMENT DETAILS :</strong></p>
      <p class="bank-detail">Bank Name : <span class="highlight">PENTACORE SUPPLIES CONSTRUCTION CORP</span></p>
      <p class="bank-detail">BDO Acct No : <span class="highlight">002818019148</span></p>
    </div>
    <div class="totals-side">
      <table class="totals-table">
        <tr>
          <td class="label-cell">TOTAL DISCOUNT</td>
          <td class="val-cell red-label">${discountTotal > 0 ? fmt(discountTotal) : '-'}</td>
        </tr>
        <tr>
          <td class="label-cell">TOTAL</td>
          <td class="val-cell">${fmt(subtotal)}</td>
        </tr>
        <tr>
          <td class="label-cell">DELIVERY CHARGE</td>
          <td class="val-cell">${shippingAmount > 0 ? fmt(shippingAmount) : '-'}</td>
        </tr>
        <tr style="display: none;">
          <td class="label-cell">ADVANCE PAYMENT</td>
          <td class="val-cell">-</td>
        </tr>
        <tr>
          <td class="label-cell">VAT INCLUSIVE</td>
          <td class="val-cell">${fmt(vatAmount)}</td>
        </tr>
        <tr style="display: none;">
          <td class="label-cell">SI/TAX</td>
          <td class="val-cell">-</td>
        </tr>
        <tr>
          <td class="label-cell grand">GRAND TOTAL</td>
          <td class="val-cell grand">${fmt(total)}</td>
        </tr>
      </table>
    </div>
  </div>

  <div class="terms-section">
    <br>
    <p><strong>REMARKS:</strong></p>
    <p>a. Quotation are valid for 3 days only.</p>
    <p>b. Items must be picked up or delivered within 2 days upon confirmation</p>
    <p>c. PAYMENT OPTIONS</p>
    <p>1. PAYMENT UPON RECEIVED OF THE ORDER: Bank transfer/Gcash before unloading your order.</p>
    <p>Note: for purchases above 50,000.</p>
    <p>Payment Method: 50% Down Payment 50% upon delivery thru Gcash/Bank transfer deposit or online.</p>
    <p>2. RETURN are strictly prohibited unless there are products issues. Should there be a problem with the items</p>
    <p>3. Please sign below and send back thru email or viber.</p>
    <p>Note: DR price only</p>
  </div>

  <div class="footer">
    <div class="sig-block">
      <div class="sig-name">${salesManagerDisplay || '&nbsp;'}</div>
      <div class="sig-label">SALES MANAGER:</div>
    </div>
    <div class="sig-block">
      <div class="sig-name">${clientName}</div>
      <div class="sig-label">CONFORME</div>
    </div>
  </div>

</body>
</html>`
}
