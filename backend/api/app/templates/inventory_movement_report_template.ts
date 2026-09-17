import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import type {
  InventoryReportPeriod,
  InventoryReportWarehouse,
  StockMovementReportTotals,
  StockMovementLedgerItem,
  StockMovementReference,
} from '@pentacore/models'

let cachedLogoDataUri: string | null = null

function getLogoDataUri(): string {
  if (cachedLogoDataUri !== null) return cachedLogoDataUri

  const candidates = [
    join(process.cwd(), 'frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(process.cwd(), 'uploads/brand/pentacore-icon-blue-3x.png'),
    join(process.cwd(), '..', 'frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(process.cwd(), '..', '..', 'frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(process.cwd(), '..', '..', '..', 'frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(process.cwd(), 'frontend/apps/portal/public/pentacore-icon-white-hq.png'),
    join(process.cwd(), 'frontend/apps/portal/public/pentacore-icon-white-3x.png'),
  ]

  const resolvedPath = candidates.find((candidate) => existsSync(candidate))
  cachedLogoDataUri = resolvedPath
    ? `data:image/png;base64,${readFileSync(resolvedPath).toString('base64')}`
    : ''

  return cachedLogoDataUri
}

export interface InventoryMovementReportTemplateData {
  companyName?: string
  logoDataUri?: string
  pageSize?: string
  period: InventoryReportPeriod
  warehouse: InventoryReportWarehouse
  transactionTypeScope?: string
  totals: StockMovementReportTotals
  items: StockMovementLedgerItem[]
  actor: {
    fullName: string
    roleName?: string
  }
  supervisor?: {
    fullName: string
    roleName?: string
  }
}

function formatNumber(num: number): string {
  return Number(num || 0).toLocaleString('en-PH')
}

/**
 * Formats a stock movement reference into a human-readable identifier
 * (e.g. Sales Order ID ORD-000042, Purchase Order PO-2026-004, Transfer Order TO-20260911-..., etc.)
 * rather than displaying database primary keys (raw UUIDs or integers).
 */
export function formatReferenceIdentifier(
  referenceType?: StockMovementReference | string | null,
  referenceId?: string | null
): string {
  if (!referenceId) return '—'

  const trimmed = referenceId.trim()
  if (!trimmed) return '—'

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)
  const isDigits = /^\d+$/.test(trimmed)

  // If already a formatted user-facing identifier, keep it as is
  if (!isUuid && !isDigits) {
    return trimmed
  }

  const normalizedType = String(referenceType || '').toUpperCase()

  if (normalizedType.includes('SALES') || normalizedType === 'SALESORDER') {
    return isDigits ? `ORD-${trimmed.padStart(6, '0')}` : `ORD-${trimmed.slice(0, 8).toUpperCase()}`
  }

  if (normalizedType.includes('PURCHASE') || normalizedType === 'PURCHASEORDER') {
    return isDigits ? `PO-${trimmed.padStart(6, '0')}` : `PO-${trimmed.slice(0, 8).toUpperCase()}`
  }

  if (normalizedType.includes('TRANSFER') || normalizedType === 'TRANSFERORDER') {
    return isDigits ? `TO-${trimmed.padStart(6, '0')}` : `TO-${trimmed.slice(0, 8).toUpperCase()}`
  }

  if (normalizedType.includes('ADJUSTMENT') || normalizedType === 'STOCKADJUSTMENT') {
    return isDigits ? `ADJ-${trimmed.padStart(6, '0')}` : `ADJ-${trimmed.slice(0, 8).toUpperCase()}`
  }

  if (normalizedType.includes('DISCREPANCY') || normalizedType === 'DISCREPANCYREPORT') {
    return isDigits ? `DR-${trimmed.padStart(6, '0')}` : `DR-${trimmed.slice(0, 8).toUpperCase()}`
  }

  if (normalizedType.includes('RETURN') || normalizedType === 'RETURNORDER') {
    return isDigits ? `RET-${trimmed.padStart(6, '0')}` : `RET-${trimmed.slice(0, 8).toUpperCase()}`
  }

  if (normalizedType.includes('INVENTORY') || normalizedType === 'INVENTORY_ORDER') {
    return isDigits ? `IO-${trimmed.padStart(6, '0')}` : `IO-${trimmed.slice(0, 8).toUpperCase()}`
  }

  // Fallback for unrecognized reference type
  if (isUuid) {
    return `REF-${trimmed.slice(0, 8).toUpperCase()}`
  }

  return trimmed
}

export function generateInventoryMovementReportHtml(
  data: InventoryMovementReportTemplateData
): string {
  const logoDataUri = data.logoDataUri || getLogoDataUri()
  const pageSizeDisplay = data.pageSize || 'A4 Landscape'

  const formattedStartDate = DateTime.fromISO(data.period.startDate).isValid
    ? DateTime.fromISO(data.period.startDate).toFormat('LLL dd, yyyy')
    : data.period.startDate
  const formattedEndDate = DateTime.fromISO(data.period.endDate).isValid
    ? DateTime.fromISO(data.period.endDate).toFormat('LLL dd, yyyy')
    : data.period.endDate
  const formattedGeneratedAt = DateTime.fromISO(data.period.generatedAt).isValid
    ? DateTime.fromISO(data.period.generatedAt).toFormat('LLL dd, yyyy hh:mm a')
    : DateTime.now().toFormat('LLL dd, yyyy hh:mm a')

  const movementRowsHtml =
    data.items.length > 0
      ? data.items
          .map((item, idx) => {
            const isAlt = idx % 2 === 1 ? ' class="row-alt"' : ''
            const formattedDate = DateTime.fromISO(item.createdAt).isValid
              ? DateTime.fromISO(item.createdAt).toFormat('LLL dd, yyyy hh:mm a')
              : item.createdAt || '—'

            let badgeClass = 'badge badge-info'
            if (item.transactionType === 'SALE') badgeClass = 'badge badge-danger'
            else if (
              item.transactionType === 'PURCHASE' ||
              item.transactionType === 'INVENTORY_RECEIPT'
            )
              badgeClass = 'badge badge-success'
            else if (item.transactionType === 'RETURN') badgeClass = 'badge badge-info'
            else if (item.transactionType === 'TRANSFER') badgeClass = 'badge badge-primary'
            else if (item.transactionType === 'ADJUSTMENT') badgeClass = 'badge badge-warning'

            const qtyVal = item.quantity
            const qtySign = qtyVal > 0 ? `+${formatNumber(qtyVal)}` : formatNumber(qtyVal)
            const qtyClass =
              qtyVal > 0 ? 'td-pos font-bold' : qtyVal < 0 ? 'td-neg font-bold' : 'font-bold'

            const displayReference = formatReferenceIdentifier(item.referenceType, item.referenceId)

            return `
      <tr${isAlt}>
        <td class="td-date font-mono">${formattedDate}</td>
        <td class="td-sku font-mono">${item.sku || '—'}</td>
        <td class="td-name">
          <div class="product-name">${item.productName}</div>
          ${item.variationName && item.variationName !== item.productName ? `<div class="variant-name">${item.variationName}</div>` : ''}
        </td>
        <td class="td-wh">${item.warehouseName || '—'}</td>
        <td class="td-type"><span class="${badgeClass}">${item.transactionType.replace(/_/g, ' ')}</span></td>
        <td class="td-ref font-mono">${displayReference}</td>
        <td class="td-num">${formatNumber(item.previousQuantity)}</td>
        <td class="td-num ${qtyClass}">${qtySign}</td>
        <td class="td-num font-bold">${formatNumber(item.newQuantity)}</td>
      </tr>
    `
          })
          .join('')
      : `<tr><td colspan="9" class="empty-message">No inventory movement transactions recorded within this timeframe.</td></tr>`

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Inventory Movement & Audit Log Report</title>
      <style>
        :root {
          --brand: #0f172a;
          --brand-primary: #1e3a8a;
          --accent: #2563eb;
          --ink: #0f172a;
          --ink-muted: #475569;
          --border: #cbd5e1;
          --border-light: #e2e8f0;
          --stripe: #f8fafc;
          --success: #15803d;
          --warning: #b45309;
          --danger: #b91c1c;
          --info: #0369a1;
        }

        @page {
          size: A4 landscape;
          margin: 10mm;
        }

        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          font-size: 11px;
          line-height: 1.35;
          margin: 0;
          padding: 0;
          color: var(--ink);
          background-color: #ffffff;
        }

        .report-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid var(--brand-primary);
          padding-bottom: 12px;
          margin-bottom: 12px;
        }

        .header-left-col {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 10px;
        }

        .brand-section {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo-badge {
          width: 48px;
          height: 48px;
          background: transparent;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
        }

        .logo-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          background: transparent;
        }

        .brand-text h1 {
          margin: 0;
          font-size: 20px;
          font-weight: 800;
          color: var(--brand-primary);
          letter-spacing: -0.02em;
          text-transform: uppercase;
          line-height: 1.1;
        }

        .brand-text p {
          margin: 3px 0 0 0;
          font-size: 11px;
          color: #334155;
          font-weight: 600;
        }

        .report-meta-left {
          display: flex;
          flex-direction: column;
          gap: 4px;
          text-align: left;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-left: 4px solid var(--brand-primary);
          border-radius: 4px;
          padding: 7px 14px;
          min-width: 360px;
        }

        .meta-line {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 11.5px;
          line-height: 1.4;
          color: #0f172a;
        }

        .meta-label {
          color: #475569;
          font-weight: 700;
          min-width: 130px;
          text-transform: uppercase;
          font-size: 10px;
          letter-spacing: 0.03em;
        }

        .meta-val {
          color: #0f172a;
          font-weight: 700;
          font-size: 11.5px;
        }

        .header-right-col {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 6px;
        }

        .report-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background-color: #f1f5f9;
          border: 1px solid #cbd5e1;
          color: #1e3a8a;
          font-size: 10.5px;
          font-weight: 800;
          padding: 5px 12px;
          border-radius: 4px;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        .report-badge-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background-color: #2563eb;
        }

        /* KPI Cards Grid - Transparent & Compact */
        .kpi-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 6px;
          margin-bottom: 10px;
        }

        .kpi-card {
          background: transparent;
          border: 1px solid var(--border);
          border-radius: 4px;
          padding: 4px 6px;
          text-align: center;
        }

        .kpi-card.highlight {
          border-color: #93c5fd;
        }

        .kpi-card.success-card {
          border-color: #86efac;
        }

        .kpi-card.danger-card {
          border-color: #fca5a5;
        }

        .kpi-label {
          font-size: 7.5px;
          text-transform: uppercase;
          font-weight: 700;
          color: var(--ink-muted);
          margin-bottom: 2px;
          letter-spacing: 0.02em;
          line-height: 1.1;
        }

        .kpi-value {
          font-size: 12px;
          font-weight: 800;
          color: var(--ink);
          line-height: 1.1;
        }

        /* Movements Ledger Table */
        .table-container {
          width: 100%;
          margin-bottom: 14px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          page-break-inside: auto;
        }

        thead {
          display: table-header-group;
        }

        tr {
          page-break-inside: avoid;
          page-break-after: auto;
        }

        th {
          background-color: var(--brand-primary);
          color: #ffffff;
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          padding: 6px 6px;
          border: 1px solid #1e293b;
          text-align: left;
        }

        th.th-num {
          text-align: right;
        }

        th.th-center {
          text-align: center;
        }

        td {
          padding: 4px 6px;
          border: 1px solid var(--border-light);
          font-size: 9.5px;
          vertical-align: middle;
        }

        .row-alt {
          background-color: var(--stripe);
        }

        .font-mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 8.5px;
        }

        .font-bold {
          font-weight: 700;
        }

        .product-name {
          font-weight: 600;
          color: var(--ink);
        }

        .variant-name {
          font-size: 8.5px;
          color: var(--ink-muted);
        }

        .td-date {
          width: 110px;
          white-space: nowrap;
          color: var(--ink-muted);
        }

        .td-sku {
          white-space: nowrap;
          width: 85px;
        }

        .td-wh {
          width: 95px;
          color: var(--ink-muted);
        }

        .td-type {
          text-align: center;
          width: 85px;
        }

        .td-ref {
          width: 95px;
          color: var(--ink-muted);
        }

        .td-num {
          text-align: right;
          white-space: nowrap;
          width: 60px;
        }

        .td-pos {
          color: var(--success);
        }

        .td-neg {
          color: var(--danger);
        }

        .badge {
          display: inline-block;
          font-size: 7.5px;
          font-weight: 700;
          padding: 2px 5px;
          border-radius: 3px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .badge-success {
          background: #dcfce7;
          color: #166534;
        }

        .badge-info {
          background: #e0f2fe;
          color: #075985;
        }

        .badge-primary {
          background: #ede9fe;
          color: #5b21b6;
        }

        .badge-warning {
          background: #fef3c7;
          color: #92400e;
        }

        .badge-danger {
          background: #fee2e2;
          color: #991b1b;
        }

        tfoot td {
          background-color: #f1f5f9;
          font-weight: 800;
          font-size: 9.5px;
          border-top: 2px solid var(--brand-primary);
          border-bottom: 2px solid var(--brand-primary);
        }

        .empty-message {
          text-align: center;
          padding: 20px;
          font-style: italic;
          color: var(--ink-muted);
        }

        /* Sign-off & Page Bottom */
        .report-bottom-section {
          margin-top: 18px;
          page-break-inside: avoid;
        }

        .signoff-section {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 28px;
          margin-top: 28px;
          margin-bottom: 12px;
          page-break-inside: avoid;
        }

        .signoff-box {
          border-top: 1px solid var(--ink);
          padding-top: 6px;
          text-align: center;
        }

        .signoff-name {
          font-weight: 700;
          font-size: 10px;
          text-transform: uppercase;
        }

        .signoff-role {
          font-size: 8.5px;
          color: var(--ink-muted);
        }

        .signoff-date {
          margin-top: 4px;
          font-size: 8.5px;
          color: var(--ink-muted);
        }

        .page-footer-note {
          margin-top: 14px;
          padding-top: 6px;
          border-top: 1px solid var(--border-light);
          font-size: 8.5px;
          color: var(--ink-muted);
          text-align: center;
        }
      </style>
    </head>
    <body>
      <!-- Report Header -->
      <div class="report-header">
        <div class="header-left-col">
          <div class="brand-section">
            <div class="logo-badge">
              ${logoDataUri ? `<img src="${logoDataUri}" alt="Store Logo" class="logo-img" />` : ''}
            </div>
            <div class="brand-text">
              <h1>${data.companyName || 'Pentacore'}</h1>
              <p>Warehouse Inventory Movements & Audit Log</p>
            </div>
          </div>

          <div class="report-meta-left">
            <div class="meta-line">
              <span class="meta-label">Warehouse:</span>
              <span class="meta-val">${data.warehouse.name}</span>
            </div>
            <div class="meta-line">
              <span class="meta-label">Reporting Period:</span>
              <span class="meta-val">${formattedStartDate} – ${formattedEndDate}</span>
            </div>
            <div class="meta-line">
              <span class="meta-label">Report Date:</span>
              <span class="meta-val">${formattedGeneratedAt}</span>
            </div>
            <div class="meta-line">
              <span class="meta-label">Movement Scope:</span>
              <span class="meta-val">${data.transactionTypeScope || 'All Movement Types'}</span>
            </div>
            <div class="meta-line">
              <span class="meta-label">Page Size:</span>
              <span class="meta-val">${pageSizeDisplay}</span>
            </div>
          </div>
        </div>

        <div class="header-right-col">
          <div class="report-badge">
            <span class="report-badge-dot"></span>
            STOCK MOVEMENT REPORT
          </div>
        </div>
      </div>

      <!-- KPI Overview Grid - Transparent & Compact -->
      <div class="kpi-grid">
        <div class="kpi-card highlight">
          <div class="kpi-label">Total Movements</div>
          <div class="kpi-value">${formatNumber(data.totals.totalMovements)}</div>
        </div>
        <div class="kpi-card success-card">
          <div class="kpi-label">Inbound (PO/Receipt)</div>
          <div class="kpi-value td-pos">+${formatNumber(data.totals.totalInbound)}</div>
        </div>
        <div class="kpi-card danger-card">
          <div class="kpi-label">Outbound (Released)</div>
          <div class="kpi-value td-neg">-${formatNumber(data.totals.totalOutbound)}</div>
        </div>
        <div class="kpi-card success-card">
          <div class="kpi-label">Customer Returns</div>
          <div class="kpi-value td-pos">+${formatNumber(data.totals.totalReturns)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Transfers In</div>
          <div class="kpi-value font-bold">+${formatNumber(data.totals.totalTransfersIn)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Transfers Out</div>
          <div class="kpi-value font-bold">-${formatNumber(data.totals.totalTransfersOut)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Net Movement Delta</div>
          <div class="kpi-value font-bold ${data.totals.netMovementDelta >= 0 ? 'td-pos' : 'td-neg'}">
            ${data.totals.netMovementDelta >= 0 ? '+' : ''}${formatNumber(data.totals.netMovementDelta)}
          </div>
        </div>
      </div>

      <!-- Itemized Movements Table -->
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>SKU</th>
              <th>Product & Variant</th>
              <th>Warehouse</th>
              <th class="th-center">Type</th>
              <th>Reference</th>
              <th class="th-num">Previous</th>
              <th class="th-num">Change</th>
              <th class="th-num">New Qty</th>
            </tr>
          </thead>
          <tbody>
            ${movementRowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="6">TOTALS (${data.items.length} Movement Records)</td>
              <td></td>
              <td class="td-num font-bold ${data.totals.netMovementDelta >= 0 ? 'td-pos' : 'td-neg'}">
                ${data.totals.netMovementDelta >= 0 ? '+' : ''}${formatNumber(data.totals.netMovementDelta)}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Sign-Off & Approvals -->
      <div class="report-bottom-section">
        <div class="signoff-section" style="${data.supervisor ? 'grid-template-columns: repeat(3, 1fr);' : 'grid-template-columns: repeat(2, 1fr); max-width: 600px; margin-left: auto; margin-right: auto;'}">
          <div class="signoff-box">
            <div class="signoff-name">${data.actor.fullName}</div>
            <div class="signoff-role">Prepared By${data.actor.roleName ? ` (${data.actor.roleName})` : ''}</div>
            <div class="signoff-date">Date: ${DateTime.now().toFormat('yyyy-LL-dd')}</div>
          </div>
          ${
            data.supervisor
              ? `
          <div class="signoff-box">
            <div class="signoff-name">${data.supervisor.fullName}</div>
            <div class="signoff-role">${data.supervisor.roleName || 'Warehouse Supervisor'}</div>
            <div class="signoff-date">Date: ________________________</div>
          </div>
          `
              : ''
          }
          <div class="signoff-box">
            <div class="signoff-name">Armand De Jesus</div>
            <div class="signoff-role">Owner</div>
            <div class="signoff-date">Date: ________________________</div>
          </div>
        </div>

        <div class="page-footer-note">
          Generated by: <strong>${data.actor.fullName}</strong>${data.actor.roleName ? ` (${data.actor.roleName})` : ''} &nbsp;|&nbsp; ${formattedGeneratedAt}
        </div>
      </div>
    </body>
    </html>
  `
}
