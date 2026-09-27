import type PurchaseRequisition from '#models/purchase_requisition'
import type User from '#models/user'
import { DateTime } from 'luxon'
import { getDefaultBrandLogoDataUri } from '#helpers/brand_logo_resolver'

function fmt(n: number): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function getUserRole(user?: any): string {
  if (!user) return ''
  if (user.roles && Array.isArray(user.roles) && user.roles.length > 0) {
    const roleNames = user.roles
      .map((r: any) => r.roleName || r.name || r.slug || '')
      .filter(Boolean)
    if (roleNames.length > 0) return roleNames.join(', ')
  }
  if (
    user.roleAssignments &&
    Array.isArray(user.roleAssignments) &&
    user.roleAssignments.length > 0
  ) {
    const roleNames = user.roleAssignments
      .map((ra: any) => ra.role?.roleName || ra.role?.name || '')
      .filter(Boolean)
    if (roleNames.length > 0) return roleNames.join(', ')
  }
  if (user.role?.roleName || user.roleName) return user.role?.roleName || user.roleName
  if (user.userType) {
    const typeStr = String(user.userType).toLowerCase()
    if (typeStr === 'root') return 'Root Administrator'
    if (typeStr === 'system_admin') return 'System Administrator'
    if (typeStr === 'warehouse_supervisor') return 'Warehouse Supervisor'
    if (typeStr === 'warehouse_checker') return 'Warehouse Checker'
    if (typeStr === 'staff') return 'Warehouse Staff'
    if (typeStr === 'employee') return 'Employee'
    return String(user.userType).replace(/_/g, ' ')
  }
  return ''
}

function formatUserWithRole(user?: any, fallbackName?: string, fallbackRole?: string): string {
  if (!user) {
    if (fallbackName && fallbackRole) return `${fallbackName} - ${fallbackRole}`
    return fallbackName || 'N/A'
  }
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || fallbackName || ''
  const role = getUserRole(user) || fallbackRole || ''
  if (name && role) return `${name} - ${role}`
  return name || fallbackName || 'N/A'
}

export function generatePurchaseRequisitionHtml(
  requisition: PurchaseRequisition,
  downloader?: User,
  customLogoDataUri?: string
): string {
  const logoDataUri = customLogoDataUri || getDefaultBrandLogoDataUri()

  const dateToday = DateTime.now().toFormat('d-MMM-yy').toUpperCase()

  const itemsHtml = requisition.items
    .map((item, idx) => {
      const amount = Number(item.amount) || 0
      const unitPrice = Number(item.price) || 0
      const totalItemPrice = amount * unitPrice
      return `
    <tr${idx % 2 === 1 ? ' class="row-alt"' : ''}>
      <td class="td-qty">${amount}</td>
      <td class="td-unit">${item.variation?.product?.measurement || 'pcs'}</td>
      <td>${item.variation?.product?.name || 'Unknown Product'} — ${item.variation?.name || 'Unknown Variant'}</td>
      <td class="td-price">₱${fmt(unitPrice)}</td>
      <td class="td-total">₱${fmt(totalItemPrice)}</td>
    </tr>
  `
    })
    .join('')

  const totalUnits = requisition.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  const totalPrice =
    Number(requisition.totalAmount) ||
    requisition.items.reduce(
      (sum, item) => sum + (Number(item.amount) || 0) * (Number(item.price) || 0),
      0
    )

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Purchase Request - ${requisition.name || requisition.id}</title>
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
          margin: 10mm 12mm;
        }
        * { box-sizing: border-box; }
        body {
          font-family: Arial, sans-serif;
          font-size: 12px;
          margin: 0;
          padding: 0;
          color: var(--ink);
        }
        .header {
          display: flex;
          align-items: center;
          gap: 16px;
          border-bottom: 2.5px solid var(--brand);
          padding-bottom: 8px;
          margin-bottom: 12px;
        }
        .header .logo {
          width: 54px;
          height: 54px;
          object-fit: contain;
          flex-shrink: 0;
        }
        .header-text {
          flex: 1;
        }
        .header-text h1 {
          margin: 0;
          font-size: 20px;
          font-weight: bold;
          color: var(--brand-dark);
          letter-spacing: 0.5px;
          line-height: 1.1;
        }
        .header-text .tagline {
          font-size: 10px;
          color: var(--muted);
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
        .pr-number {
          font-size: 15px;
          font-weight: bold;
          color: var(--brand-dark);
          margin-top: 2px;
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
          margin-bottom: 12px;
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
          width: 60px;
          text-align: center;
          font-weight: bold;
        }
        .td-unit {
          width: 60px;
          text-align: center;
          font-weight: bold;
        }
        .td-price {
          width: 100px;
          text-align: right;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
        .td-total {
          width: 110px;
          text-align: right;
          font-weight: bold;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
        .bottom-section {
          display: flex;
          justify-content: flex-end;
          margin-top: 8px;
          margin-bottom: 12px;
        }
        .totals-side {
          width: 280px;
          font-size: 11px;
        }
        .totals-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #d7d7d7;
          border-radius: 3px;
          overflow: hidden;
          margin-bottom: 0;
        }
        .totals-table td {
          padding: 5px 10px;
          border: none;
          border-bottom: 1px solid #e6e6e6;
        }
        .totals-table tr:last-child td {
          border-bottom: none;
        }
        .totals-table .label-cell {
          text-align: right;
          font-weight: bold;
          padding-right: 12px;
          color: var(--muted);
        }
        .totals-table .val-cell {
          text-align: right;
          width: 130px;
          font-weight: bold;
        }
        .totals-table .grand {
          background: var(--brand);
          color: #fff;
          font-weight: bold;
          font-size: 12px;
        }
        .totals-table .grand.label-cell {
          color: #fff;
        }
        .footer {
          display: flex;
          justify-content: space-between;
          margin-top: 16px;
          text-align: center;
        }
        .signature-block {
          width: 30%;
          break-inside: avoid;
        }
        .signature-name {
          font-weight: bold;
          margin-bottom: 6px;
          min-height: 18px;
          text-transform: uppercase;
          border-bottom: 1px solid var(--line);
          padding-bottom: 4px;
        }
        .signature-title {
          font-weight: bold;
          font-size: 10px;
          color: var(--muted);
          margin-top: 3px;
        }
        .sig-footer {
          display: flex;
          justify-content: flex-start;
          gap: 40px;
          margin-top: 14px;
          padding-top: 6px;
          border-top: 1px solid #d7d7d7;
        }
        .sig-block {
          min-width: 200px;
        }
        .sig-label {
          font-size: 10px;
          font-weight: bold;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 6px;
        }
        .sig-line {
          border-bottom: 1px solid var(--line);
          min-height: 28px;
          margin-bottom: 4px;
        }
        .sig-name {
          font-weight: bold;
          font-size: 12px;
          text-transform: uppercase;
          color: var(--ink);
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
          <span class="doc-type">PURCHASE REQUEST</span>
        </div>
      </div>

      <div class="info-section">
        <div class="info-left">
           <div class="info-date">Date: ${dateToday}</div>
           <div class="po-number">PR#: ${requisition.name || 'N/A'}</div>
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
            <th>DESCRIPTION</th>
            <th class="td-price" style="text-align: right;">PRICE</th>
            <th class="td-total" style="text-align: right;">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div class="bottom-section">
        <div class="totals-side">
          <table class="totals-table">
            <tr>
              <td class="label-cell">TOTAL UNITS</td>
              <td class="val-cell">${totalUnits}</td>
            </tr>
            <tr>
              <td class="label-cell grand">TOTAL PRICE</td>
              <td class="val-cell grand">₱${fmt(totalPrice)}</td>
            </tr>
          </table>
        </div>
      </div>

      ${(() => {
        const creatorUser = (requisition as any).creator
        const checkerLabel = 'Checker'
        const preparerLabel = 'Preparer'
        const checkerDisplay = formatUserWithRole(creatorUser, 'Purchasing Staff', checkerLabel)

        // Determine if downloader is the same person as the creator
        const creatorId = creatorUser?.id
        const downloaderId = (downloader as any)?.id
        const isSamePerson =
          downloader && creatorId && downloaderId && String(creatorId) === String(downloaderId)

        if (isSamePerson || !downloader) {
          // Only one block — Prepared By (the creator / no separate downloader)
          return `
        <div class="sig-footer">
          <div class="sig-block">
            <div class="sig-label">Prepared By</div>
            <div class="sig-line"></div>
            <div class="sig-name">${checkerDisplay}</div>
          </div>
        </div>
          `
        } else {
          // Two blocks — Checker (creator) and Preparer (downloader)
          const preparerDisplay = formatUserWithRole(downloader as any, 'Staff', preparerLabel)
          return `
        <div class="sig-footer">
          <div class="sig-block">
            <div class="sig-label">Checker</div>
            <div class="sig-line"></div>
            <div class="sig-name">${checkerDisplay}</div>
          </div>
          <div class="sig-block">
            <div class="sig-label">Preparer</div>
            <div class="sig-line"></div>
            <div class="sig-name">${preparerDisplay}</div>
          </div>
        </div>
          `
        }
      })()}

    </body>
    </html>
  `
}
