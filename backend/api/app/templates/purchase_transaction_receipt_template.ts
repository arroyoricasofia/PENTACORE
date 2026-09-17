import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import { PurchaseOrderType } from '@pentacore/models'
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

function formatCurrency(amount: number): string {
  return amount.toLocaleString('en-US', {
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
    if (roleNames.length > 0) {
      return roleNames.join(', ')
    }
  }
  if (
    user.roleAssignments &&
    Array.isArray(user.roleAssignments) &&
    user.roleAssignments.length > 0
  ) {
    const roleNames = user.roleAssignments
      .map((ra: any) => ra.role?.roleName || ra.role?.name || '')
      .filter(Boolean)
    if (roleNames.length > 0) {
      return roleNames.join(', ')
    }
  }
  if (user.role?.roleName || user.roleName) {
    return user.role?.roleName || user.roleName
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

function formatUserWithRole(user?: any, fallbackName?: string, fallbackRole?: string): string {
  if (!user) {
    if (fallbackName && fallbackRole) {
      return `${fallbackName} - ${fallbackRole}`
    }
    return fallbackName || 'N/A'
  }
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || fallbackName || ''
  const role = getUserRole(user) || fallbackRole || ''
  if (name && role) {
    return `${name} - ${role}`
  }
  return name || role || 'N/A'
}

export function generatePurchaseTransactionReceiptHtml(requisition: PurchaseRequisition): string {
  const logoDataUri = getLogoDataUri()
  const purchaseOrder = requisition.purchaseOrder
  const inventoryOrder = purchaseOrder?.inventoryOrder

  const dateCreated = requisition.createdAt
    ? requisition.createdAt.toFormat('dd-MMM-yyyy').toUpperCase()
    : 'N/A'
  const dateReceived = inventoryOrder?.updatedAt
    ? inventoryOrder.updatedAt.toFormat('dd-MMM-yyyy').toUpperCase()
    : dateCreated
  const dateCompleted = inventoryOrder?.completedAt
    ? inventoryOrder.completedAt.toFormat('dd-MMM-yyyy HH:mm').toUpperCase()
    : DateTime.now().toFormat('dd-MMM-yyyy HH:mm').toUpperCase()

  const ioItems = inventoryOrder?.items || []

  // Reconcile items
  let totalRequestedUnits = 0
  let totalConfirmedUnits = 0
  let totalReceivedGoodUnits = 0
  let totalDamagedUnits = 0
  let totalShortageUnits = 0
  let totalInvoicedAmount = 0
  let totalAcceptedValue = 0
  let totalDiscrepancyCost = 0

  const itemsRows = requisition.items.map((reqItem, idx) => {
    const ioItem = ioItems.find((i) => i.variationId === reqItem.variationId)

    const requestedQty = Number(reqItem.amount) || 0
    const confirmedQty = Number(ioItem?.expectedAmount ?? reqItem.amount) || 0
    const receivedGoodQty = Number(ioItem?.received ?? confirmedQty) || 0
    const damagedQty =
      (Number(ioItem?.receivedDamaged) || 0) + (Number(ioItem?.receivedSemiDamaged) || 0)
    const shortageQty = Math.max(0, confirmedQty - (receivedGoodQty + damagedQty))

    const unitPrice = Number(reqItem.price) || 0
    const invoicedLineTotal = confirmedQty * unitPrice
    const acceptedLineTotal = receivedGoodQty * unitPrice
    const discrepancyLineCost = (damagedQty + shortageQty) * unitPrice

    totalRequestedUnits += requestedQty
    totalConfirmedUnits += confirmedQty
    totalReceivedGoodUnits += receivedGoodQty
    totalDamagedUnits += damagedQty
    totalShortageUnits += shortageQty
    totalInvoicedAmount += invoicedLineTotal
    totalAcceptedValue += acceptedLineTotal
    totalDiscrepancyCost += discrepancyLineCost

    const hasIssue = damagedQty > 0 || shortageQty > 0

    return `
      <tr class="${idx % 2 === 1 ? 'row-alt' : ''}${hasIssue ? ' row-issue' : ''}">
        <td class="text-center">${idx + 1}</td>
        <td>
          <div class="product-name">${reqItem.variation?.product?.name || 'Item'}</div>
          <div class="product-variant">${reqItem.variation?.name || ''}</div>
        </td>
        <td class="sku-cell font-mono">${reqItem.variation?.sku || 'N/A'}</td>
        <td class="text-center">${reqItem.variation?.product?.measurement || 'pcs'}</td>
        <td class="text-right">${requestedQty}</td>
        <td class="text-right">${confirmedQty}</td>
        <td class="text-right font-bold text-success">${receivedGoodQty}</td>
        <td class="text-right ${damagedQty > 0 || shortageQty > 0 ? 'text-danger font-bold' : 'text-muted'}">
          ${damagedQty > 0 ? `${damagedQty} dmg` : ''}${damagedQty > 0 && shortageQty > 0 ? ', ' : ''}${shortageQty > 0 ? `${shortageQty} short` : ''}${damagedQty === 0 && shortageQty === 0 ? '—' : ''}
        </td>
        <td class="text-right font-mono">₱${formatCurrency(unitPrice)}</td>
        <td class="text-right font-mono font-bold">₱${formatCurrency(acceptedLineTotal)}</td>
      </tr>
    `
  })

  // Discrepancy details block
  const discrepancyReports = inventoryOrder?.discrepancyReports || []
  const hasDiscrepancies = discrepancyReports.length > 0

  const discrepancyHtml = hasDiscrepancies
    ? `
    <div class="discrepancy-section">
      <div class="section-title text-danger">Reported Discrepancies & Damage Audit</div>
      <table class="sub-table">
        <thead>
          <tr>
            <th>Report Reason</th>
            <th>Pallet #</th>
            <th>Supervisor / Notes</th>
            <th>Damaged Qty</th>
            <th>Semi-Damaged Qty</th>
          </tr>
        </thead>
        <tbody>
          ${discrepancyReports
            .map(
              (dr) => `
            <tr>
              <td class="font-bold">${dr.reason?.replace(/_/g, ' ') || 'Discrepancy'}</td>
              <td>${dr.pallet ?? 'N/A'}</td>
              <td>${dr.description || 'Inspected at dock'}</td>
              <td class="text-danger font-bold">${dr.items?.reduce((s, i) => s + (i.damaged || 0), 0) || 0}</td>
              <td class="text-warning font-bold">${dr.items?.reduce((s, i) => s + (i.semiDamaged || 0), 0) || 0}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `
    : ''

  const receivingStatusLabel = inventoryOrder?.receivingStatus
    ? inventoryOrder.receivingStatus.toUpperCase()
    : 'VERIFIED'

  const creatorDisplay = formatUserWithRole(
    requisition.creator,
    'Purchasing Staff',
    'Purchasing Staff'
  )

  const confirmerDisplay = formatUserWithRole(
    inventoryOrder?.creator || requisition.creator,
    'Purchasing Staff',
    'Purchasing Staff'
  )

  const verifierDisplay = formatUserWithRole(
    inventoryOrder?.verifier,
    'Warehouse Supervisor',
    'Warehouse Supervisor'
  )

  const staffDisplay = inventoryOrder?.staff?.length
    ? inventoryOrder.staff.map((s) => formatUserWithRole(s, '', 'Warehouse Staff')).join(', ')
    : 'Dock Intake Team - Warehouse Staff'

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Purchase & Receiving Transaction Receipt - ${requisition.name}</title>
      <style>
        :root {
          --brand: #0b4f9e;
          --brand-dark: #06315f;
          --ink: #1e293b;
          --muted: #64748b;
          --light-border: #cbd5e1;
          --stripe: #f8fafc;
          --danger: #dc2626;
          --success: #16a34a;
          --warning: #d97706;
          --note-bg: #eff6ff;
        }

        @page {
          size: A4 landscape;
          margin: 12mm 15mm;
        }

        * { box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          font-size: 11.5px;
          line-height: 1.4;
          margin: 0;
          padding: 0;
          color: var(--ink);
        }

        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid var(--brand);
          padding-bottom: 10px;
          margin-bottom: 12px;
        }

        .header-brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo {
          width: 52px;
          height: 52px;
          object-fit: contain;
        }

        .company-name {
          font-size: 18px;
          font-weight: 800;
          color: var(--brand-dark);
          letter-spacing: 0.5px;
          margin: 0;
          line-height: 1.1;
        }

        .doc-tagline {
          font-size: 9.5px;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: var(--muted);
          margin-top: 3px;
        }

        .header-badge {
          text-align: right;
        }

        .doc-title {
          font-size: 14px;
          font-weight: 800;
          color: var(--brand);
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        .status-chip {
          display: inline-block;
          font-size: 10px;
          font-weight: 700;
          padding: 3px 10px;
          border-radius: 9999px;
          background: #dcfce7;
          color: #15803d;
          margin-top: 4px;
          border: 1px solid #86efac;
        }

        .status-chip.SHORTAGE, .status-chip.DAMAGED, .status-chip.MULTIPLE_DISCREPANCIES {
          background: #fef2f2;
          color: #b91c1c;
          border-color: #fca5a5;
        }

        /* Meta details grid */
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px 16px;
          background: var(--stripe);
          border: 1px solid var(--light-border);
          border-radius: 6px;
          padding: 10px 14px;
          margin-bottom: 14px;
        }

        .meta-item {
          display: flex;
          flex-direction: column;
        }

        .meta-label {
          font-size: 9px;
          text-transform: uppercase;
          color: var(--muted);
          font-weight: 700;
          letter-spacing: 0.5px;
        }

        .meta-value {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--ink);
          margin-top: 1px;
        }

        /* Main Table */
        table.main-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 12px;
          font-size: 11px;
        }

        table.main-table th {
          background: #f1f5f9;
          color: #334155;
          font-size: 9.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          padding: 6px 8px;
          border: 1px solid var(--light-border);
        }

        table.main-table td {
          padding: 6px 8px;
          border: 1px solid var(--light-border);
          vertical-align: middle;
        }

        table.main-table tr.row-alt {
          background: #fcfcfd;
        }

        table.main-table tr.row-issue {
          background: #fffbfa;
        }

        .product-name {
          font-weight: 600;
          color: var(--ink);
        }

        .product-variant {
          font-size: 10px;
          color: var(--muted);
        }

        .sku-cell {
          font-size: 10px;
        }

        .font-mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }

        .font-bold { font-weight: 700; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .text-danger { color: var(--danger); }
        .text-success { color: var(--success); }
        .text-warning { color: var(--warning); }
        .text-muted { color: var(--muted); }

        /* Discrepancy Table */
        .discrepancy-section {
          background: #fff5f5;
          border: 1px solid #fecaca;
          border-left: 4px solid var(--danger);
          border-radius: 4px;
          padding: 8px 12px;
          margin-bottom: 12px;
        }

        .section-title {
          font-size: 10.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 6px;
        }

        table.sub-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10px;
        }

        table.sub-table th, table.sub-table td {
          padding: 4px 6px;
          border: 1px solid #fca5a5;
          text-align: left;
        }

        table.sub-table th {
          background: #fee2e2;
          font-weight: 700;
        }

        /* Financial Summary Box */
        .financial-summary {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 14px;
        }

        .summary-card {
          width: 320px;
          background: #f8fafc;
          border: 1.5px solid var(--brand);
          border-radius: 6px;
          overflow: hidden;
        }

        .summary-row {
          display: flex;
          justify-content: space-between;
          padding: 5px 12px;
          font-size: 11px;
          border-bottom: 1px solid #e2e8f0;
        }

        .summary-row.grand-total {
          background: var(--brand);
          color: #ffffff;
          font-weight: 700;
          font-size: 12.5px;
          border-bottom: none;
        }

        .summary-row.grand-total .val {
          color: #ffffff;
        }

        /* Signatures footer */
        .signatures-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          margin-top: 10px;
          padding-top: 8px;
        }

        .sig-box {
          border-top: 1.5px solid #94a3b8;
          padding-top: 4px;
          text-align: center;
        }

        .sig-role {
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          color: var(--muted);
          letter-spacing: 0.5px;
        }

        .sig-name {
          font-size: 11px;
          font-weight: 600;
          color: var(--ink);
          margin-top: 2px;
        }

        .sig-date {
          font-size: 9px;
          color: var(--muted);
          margin-top: 1px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="header-brand">
          ${logoDataUri ? `<img src="${logoDataUri}" class="logo" alt="Logo" />` : ''}
          <div>
            <h1 class="company-name">PENTACORE</h1>
            <div class="doc-tagline">Supplies Construction Corporation • Goods Receiving & Transaction Audit Receipt</div>
          </div>
        </div>
        <div class="header-badge">
          <div class="doc-title">TRANSACTION RECEIPT</div>
          <div class="status-chip ${receivingStatusLabel}">${receivingStatusLabel} • COMPLETED</div>
        </div>
      </div>

      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Requisition #:</span>
          <span class="meta-value font-mono">${requisition.name || 'N/A'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Proforma Invoice #:</span>
          <span class="meta-value font-mono">${inventoryOrder?.name || 'N/A'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Supplier:</span>
          <span class="meta-value">${requisition.supplier?.name || 'N/A'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Warehouse Destination:</span>
          <span class="meta-value">${requisition.warehouse?.name || 'Main Warehouse'}</span>
        </div>

        <div class="meta-item">
          <span class="meta-label">PO Track:</span>
          <span class="meta-value">${requisition.type === PurchaseOrderType.BACKORDER ? 'Backorder Fulfillment' : 'General Purchase'}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Date Ordered:</span>
          <span class="meta-value">${dateCreated}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Dock Received Date:</span>
          <span class="meta-value">${dateReceived}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Pallets (Recv / Exp):</span>
          <span class="meta-value">${inventoryOrder?.receivedPallets ?? inventoryOrder?.expectedPallets ?? 'N/A'} / ${inventoryOrder?.expectedPallets ?? 'N/A'}</span>
        </div>
      </div>

      <table class="main-table">
        <thead>
          <tr>
            <th style="width: 25px;">#</th>
            <th>Item & Variant Description</th>
            <th style="width: 90px;">SKU</th>
            <th style="width: 45px;" class="text-center">Unit</th>
            <th style="width: 55px;" class="text-right">Req Qty</th>
            <th style="width: 55px;" class="text-right">Conf Qty</th>
            <th style="width: 65px;" class="text-right">Recv Good</th>
            <th style="width: 80px;" class="text-right">Discrepancy</th>
            <th style="width: 85px;" class="text-right">Unit Cost</th>
            <th style="width: 95px;" class="text-right">Accepted Value</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows.join('')}
        </tbody>
      </table>

      ${discrepancyHtml}

      <div class="financial-summary">
        <div class="summary-card">
          <div class="summary-row">
            <span class="text-muted">Total Units Accepted (Live Stock):</span>
            <span class="font-bold text-success">${totalReceivedGoodUnits} units</span>
          </div>
          <div class="summary-row">
            <span class="text-muted">Total Invoiced Units (Proforma):</span>
            <span class="font-bold">${totalConfirmedUnits} units</span>
          </div>
          ${
            totalDiscrepancyCost > 0
              ? `
            <div class="summary-row text-danger">
              <span>Discrepancy Variance Value:</span>
              <span class="font-bold font-mono">-₱${formatCurrency(totalDiscrepancyCost)}</span>
            </div>
          `
              : ''
          }
          <div class="summary-row grand-total">
            <span>NET INVENTORY VALUE ACCEPTED:</span>
            <span class="val font-mono">₱${formatCurrency(totalAcceptedValue)}</span>
          </div>
        </div>
      </div>

      <div class="signatures-grid">
        <div class="sig-box">
          <div class="sig-role">Requisition Prepared By</div>
          <div class="sig-name">${creatorDisplay}</div>
          <div class="sig-date">${dateCreated}</div>
        </div>
        <div class="sig-box">
          <div class="sig-role">Proforma Invoice Confirmed By</div>
          <div class="sig-name">${confirmerDisplay}</div>
          <div class="sig-date">${dateCreated}</div>
        </div>
        <div class="sig-box">
          <div class="sig-role">Dock Inspected & Counted By</div>
          <div class="sig-name">${staffDisplay}</div>
          <div class="sig-date">${dateReceived}</div>
        </div>
        <div class="sig-box">
          <div class="sig-role">Verified & Finalized (Supervisor)</div>
          <div class="sig-name">${verifierDisplay}</div>
          <div class="sig-date">${dateCompleted}</div>
        </div>
      </div>
    </body>
    </html>
  `
}
