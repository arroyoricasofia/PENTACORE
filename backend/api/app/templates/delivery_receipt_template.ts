import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import type ReleaseForm from '#models/release_form'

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

function getUserRole(user?: any): string {
  if (!user) return ''
  if (user.roles && Array.isArray(user.roles) && user.roles.length > 0) {
    return user.roles
      .map((r: any) => r.roleName || r.name || r.slug || '')
      .filter(Boolean)
      .join(', ')
  }
  if (user.userType) {
    return String(user.userType).replace(/_/g, ' ')
  }
  return ''
}

export function generateDeliveryReceiptHtml(
  release: ReleaseForm,
  preparedByName?: string,
  checkByName?: string,
  salesManagerName?: string,
  preparedByRole?: string,
  checkByRole?: string
): string {
  const preparedBy =
    preparedByName?.trim().toUpperCase() ||
    (release.releaser
      ? `${release.releaser.firstName} ${release.releaser.lastName}`.trim().toUpperCase()
      : '')
  const checkBy =
    checkByName?.trim().toUpperCase() ||
    (release.checker
      ? `${release.checker.firstName} ${release.checker.lastName}`.trim().toUpperCase()
      : '')
  const preparedRole =
    preparedByRole?.trim().toUpperCase() || getUserRole(release.releaser).trim().toUpperCase()
  const checkRole =
    checkByRole?.trim().toUpperCase() || getUserRole(release.checker).trim().toUpperCase()
  const salesManager = salesManagerName?.trim().toUpperCase() || 'ONLINE ORDER'
  const logoDataUri = getLogoDataUri()

  const order = release.customerOrder
  const invOrder = release.inventoryOrder
  const customer = order?.customer
  const profile = customer?.customerProfile

  const companyName = profile?.companyName?.toUpperCase() || ''
  const clientName = customer
    ? `${customer.firstName} ${customer.lastName}`.trim().toUpperCase()
    : invOrder
      ? `TRANSFER TO: ${invOrder.warehouse?.name || 'DESTINATION WAREHOUSE'}`.toUpperCase()
      : 'GUEST CUSTOMER'
  const phone = order?.customerPhone || ''
  const address =
    order?.shippingAddress ||
    invOrder?.warehouse?.address?.addressLine ||
    invOrder?.warehouse?.name ||
    ''
  const dateStr = release.createdAt
    ? DateTime.fromISO(release.createdAt.toString()).toFormat('dd-MMM-yy').toUpperCase()
    : DateTime.now().toFormat('dd-MMM-yy').toUpperCase()

  const trackingId = order?.trackingIdNumber
    ? order.trackingIdNumber || `ORD-${order.trackingIdNumber}`
    : invOrder?.name || (invOrder?.id ? `TO-${invOrder.id}` : 'N/A')

  const releaseItems = release.items || []

  const fmt = (val: number) =>
    val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  let subtotal = 0
  let discountTotal = 0

  const MIN_ROWS = 15

  const itemRowsHtml = releaseItems
    .map((releaseItem, idx) => {
      const orderItem = (releaseItem as any).orderItem || (releaseItem as any).inventoryOrderItem
      const name = orderItem?.variation?.name || 'N/A'
      const measurement =
        orderItem?.variation?.product?.category?.measurement ||
        orderItem?.variation?.product?.measurement ||
        'pcs'

      const qty = releaseItem.quantity || 0
      const unitPrice = Number.parseFloat(
        orderItem?.unitPrice || orderItem?.variation?.buyingPrice || '0'
      )

      const orderedQty = orderItem?.quantity || orderItem?.expectedAmount || 1
      const orderDiscountTotal = Number.parseFloat(orderItem?.discountTotal || '0')
      const discountPerUnit = orderedQty > 0 ? orderDiscountTotal / orderedQty : 0

      const rawLineSubtotal = qty * unitPrice
      const lineDiscount = discountPerUnit * qty
      const lineTotal = rawLineSubtotal - lineDiscount

      subtotal += rawLineSubtotal
      discountTotal += lineDiscount

      const rowClass = idx % 2 === 1 ? ' class="row-alt"' : ''

      return `
      <tr${rowClass}>
        <td class="cell-center">${qty}</td>
        <td class="cell-center">${measurement}</td>
        <td>${name}</td>
        <td class="cell-right">${fmt(unitPrice)}</td>
        <td class="cell-right">${lineDiscount > 0 ? fmt(discountPerUnit) : ''}</td>
        <td class="cell-right">${fmt(lineTotal)}</td>
        <td class="cell-right">${fmt(lineTotal)}</td>
      </tr>`
    })
    .join('')

  const total = subtotal - discountTotal

  const listLength = releaseItems.length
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
      --stamp: #c62828;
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
    .font-bold { font-weight: bold; }
    .info-date {
      display: inline-block;
      font-size: 9px;
      color: var(--muted);
      margin-bottom: 2px;
    }
    .client-name {
      font-size: 12px;
      font-weight: bold;
    }
    .prepared-by {
      font-size: 9px;
      color: var(--muted);
    }
    .sales-manager-line {
      font-size: 9px;
      font-weight: bold;
      color: var(--brand-dark);
      margin-top: 2px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
      font-size: 9.5px;
    }
    th, td {
      border: 1px solid var(--line);
      padding: 4px 6px;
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
    .col-less  { width: 50px; }
    .col-disc  { width: 70px; }
    .col-total { width: 70px; }

    .bottom-section {
      display: flex;
      gap: 15px;
      margin-top: 10px;
      position: relative;
    }
    .paid-stamp-box {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .paid-stamp {
      border: 3px double var(--stamp);
      color: var(--stamp);
      font-family: 'Courier New', Courier, monospace;
      font-size: 20px;
      font-weight: bold;
      padding: 8px 16px;
      text-align: center;
      text-transform: uppercase;
      transform: rotate(-8deg);
      border-radius: 4px;
      opacity: 0.85;
      line-height: 1.1;
    }
    .paid-stamp .date-line {
      font-size: 14px;
      margin-top: 2px;
    }
    .totals-side { width: 260px; font-size: 9px; }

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
    .totals-table .val-cell   { text-align: right; width: 85px; }
    .totals-table .grand { background: var(--brand); color: #fff; font-weight: bold; font-size: 10px; }
    .totals-table .grand.label-cell { color: #fff; }
    .totals-table .red-label { color: var(--brand-dark); font-weight: bold; }

    .footer {
      display: flex;
      justify-content: space-between;
      margin-top: 40px;
      text-align: center;
    }
    .sig-block { width: 30%; }
    .sig-name  { font-weight: bold; color: var(--brand-dark); min-height: 25px; margin-bottom: 2px; font-size: 10px; display: flex; align-items: flex-end; justify-content: center; }
    .sig-label { font-weight: bold; font-size: 9px; border-top: 1px solid var(--line); padding-top: 4px; color: var(--muted); }
    .sig-role  { font-size: 8.5px; color: var(--muted); margin-top: 2px; text-transform: uppercase; }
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
      <span class="doc-type">DELIVERY RECEIPT</span>
      <div class="tracking">ORD# ${trackingId}</div>
    </div>
  </div>

  <div class="info-section">
    <div class="info-left">
      <div class="info-date">${dateStr}</div>
      ${companyName ? `<div class="font-bold">${companyName}</div>` : ''}
      <div class="client-name">${clientName}</div>
      ${phone ? `<div>${phone}</div>` : ''}
      ${address ? `<div>${address}</div>` : ''}
    </div>
    <div class="info-right">
      <div class="sales-manager-line">SALES MANAGER: ${salesManager}</div>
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
    <div class="paid-stamp-box">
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
        <tr style="display: none;">
          <td class="label-cell">ADVANCE PAYMENT</td>
          <td class="val-cell">-</td>
        </tr>
        <tr>
          <td class="label-cell grand">GRAND TOTAL</td>
          <td class="val-cell grand">${fmt(total)}</td>
        </tr>
      </table>
    </div>
  </div>

  <div class="footer">
    <div class="sig-block">
      <div class="sig-name">${checkBy} - ${checkRole}</div>
      <div class="sig-label">Check by</div>
    </div>
    <div class="sig-block">
      <div class="sig-name sig-blue">${preparedBy} - ${preparedRole}</div>
      <div class="sig-label">Prepared by</div>
    </div>
    <div class="sig-block">
      <div class="sig-name">${clientName}</div>
      <div class="sig-label">Received by</div>
    </div>
  </div>

</body>
</html>`
}
