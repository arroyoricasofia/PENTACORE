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
    const roleNames = user.roles
      .map((r: any) => r.roleName || r.name || r.slug || '')
      .filter(Boolean)
    if (roleNames.length > 0) {
      return roleNames.join(', ')
    }
  }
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

export function generateReleaseFormHtml(releaseForm: ReleaseForm): string {
  const customerOrder = releaseForm.customerOrder
  const inventoryOrder = releaseForm.inventoryOrder
  const logoDataUri = getLogoDataUri()

  let customerName = 'GUEST CUSTOMER'
  let phone = ''
  let address = ''
  let orderDate = ''
  let orderNumber = ''

  if (customerOrder) {
    const customerUser = customerOrder.customer
    customerName = customerUser
      ? `${customerUser.firstName} ${customerUser.lastName}`.trim().toUpperCase()
      : 'GUEST CUSTOMER'
    phone = customerOrder.customerPhone || ''
    address = customerOrder.shippingAddress || ''
    orderDate = customerOrder.createdAt
      ? customerOrder.createdAt.toFormat('d-MMM-yy').toUpperCase()
      : ''
    orderNumber = `ORD# ${customerOrder.trackingIdNumber}`
  } else if (inventoryOrder) {
    customerName =
      `TRANSFER TO: ${inventoryOrder.warehouse?.name || 'DESTINATION WAREHOUSE'}`.toUpperCase()
    address = inventoryOrder.warehouse?.address?.addressLine || inventoryOrder.warehouse?.name || ''
    phone = ''
    orderDate = inventoryOrder.createdAt
      ? inventoryOrder.createdAt.toFormat('d-MMM-yy').toUpperCase()
      : ''
    orderNumber = inventoryOrder.name || `TO-${inventoryOrder.id}`
  }

  const dateToday = DateTime.now().toFormat('d-MMM-yy').toUpperCase()

  const encoderName = releaseForm.releaser
    ? `${releaseForm.releaser.firstName} ${releaseForm.releaser.lastName}`.trim().toUpperCase()
    : ''
  const encoderRole = getUserRole(releaseForm.releaser).trim().toUpperCase()

  const checkerName = releaseForm.checker
    ? `${releaseForm.checker.firstName} ${releaseForm.checker.lastName}`.trim().toUpperCase()
    : ''
  const checkerRole = getUserRole(releaseForm.checker).trim().toUpperCase()

  const recipientRole = customerOrder ? 'CUSTOMER' : 'RECEIVING STAFF'

  const itemsHtml = releaseForm.items
    .map((item, idx) => {
      const orderItem = item.orderItem || item.inventoryOrderItem
      const unit = (orderItem as any)?.variation?.product?.measurement || 'pcs'
      const name = (orderItem as any)?.variation?.name || 'Unknown Item'
      return `
    <tr${idx % 2 === 1 ? ' class="row-alt"' : ''}>
      <td class="td-qty">${item.quantity}</td>
      <td class="td-unit">${unit}</td>
      <td>${name}</td>
    </tr>
  `
    })
    .join('')

  const itemCount = releaseForm.items.length
  const emptyRowsCount = Math.max(0, 10 - itemCount)
  const emptyRowsHtml = Array.from({ length: emptyRowsCount })
    .map(
      (_, idx) => `
    <tr${(itemCount + idx) % 2 === 1 ? ' class="row-alt"' : ''}>
      <td class="td-qty">&nbsp;</td>
      <td class="td-unit">&nbsp;</td>
      <td>&nbsp;</td>
    </tr>
  `
    )
    .join('')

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
        .text-blue {
          color: var(--brand);
        }
        .font-bold {
          font-weight: bold;
        }
        .order-date {
          font-size: 11px;
          color: var(--muted);
          margin-bottom: 2px;
        }
        .status-new {
          color: var(--brand);
          font-weight: bold;
          display: inline-block;
          font-size: 11px;
          border: 1px solid var(--brand);
          border-radius: 2px;
          padding: 0 4px;
          margin-right: 6px;
        }
        .customer-name {
          font-size: 14px;
          font-weight: bold;
        }
        .info-right .rf-number {
          font-size: 15px;
          font-weight: bold;
          color: var(--brand-dark);
        }
        .info-right .po-number {
          font-size: 12px;
          font-weight: bold;
          color: var(--brand);
          margin-top: 2px;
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
          background: var(--brand);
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
          width: 100px;
          text-align: center;
          font-weight: bold;
        }
        .footer {
          display: flex;
          justify-content: space-between;
          margin-top: 35px;
          text-align: center;
        }
        .signature-block {
          width: 30%;
          break-inside: avoid;
        }
        .signature-header {
          font-size: 11px;
          font-weight: bold;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 24px;
        }
        .signature-name {
          font-weight: bold;
          font-size: 12px;
          margin-bottom: 4px;
          min-height: 18px;
          text-transform: uppercase;
          border-bottom: 1px solid var(--line);
          padding-bottom: 4px;
        }
        .signature-role {
          font-size: 10px;
          color: var(--muted);
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 0.3px;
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
          <span class="doc-type">RELEASE FORM</span>
        </div>
      </div>

      <div class="info-section">
        <div class="info-left">
           <div class="order-date">${orderDate}</div>
           <div><span class="status-new">NEW</span></div>
           <div class="customer-name">${customerName}</div>
           <div class="font-bold">${phone}</div>
           <div class="font-bold">${address}</div>
        </div>
        <div class="info-right">
           <div class="order-date">${dateToday}</div>
           <div class="rf-number">RF# ${releaseForm.releaseName}</div>
           <div class="po-number">${orderNumber}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th class="td-qty">QTY</th>
            <th class="td-unit">UNIT</th>
            <th>DESCRIPTION</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          ${emptyRowsHtml}
        </tbody>
      </table>

      <div class="footer">
        <div class="signature-block">
          <div class="signature-header">CHECKED BY</div>
          <div class="signature-name text-blue">${checkerName || '&nbsp;'}</div>
          <div class="signature-role">${checkerRole || 'Warehouse Checker'}</div>
        </div>
        <div class="signature-block">
          <div class="signature-header">PREPARED BY</div>
          <div class="signature-name text-red">${encoderName || '&nbsp;'}</div>
          <div class="signature-role">${encoderRole || 'Warehouse Staff'}</div>
        </div>
        <div class="signature-block">
          <div class="signature-header">RECEIVED BY</div>
          <div class="signature-name text-red">${customerName || '&nbsp;'}</div>
          <div class="signature-role">${recipientRole || 'Customer'}</div>
        </div>
      </div>
    </body>
    </html>
  `
}
