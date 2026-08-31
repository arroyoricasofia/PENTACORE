import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'
import type {
  InventoryReportPeriod,
  InventoryReportWarehouse,
  InventoryReportKpis,
  InventoryReportValuation,
  DamageBreakdownItem,
  InventoryLedgerItem,
} from '@pentacore/models'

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

export interface InventoryReportTemplateData {
  companyName?: string
  period: InventoryReportPeriod
  warehouse: InventoryReportWarehouse
  kpis: InventoryReportKpis
  valuation: InventoryReportValuation
  damageBreakdown: DamageBreakdownItem[]
  ledgerItems: InventoryLedgerItem[]
  actor: {
    fullName: string
    roleName?: string
  }
}

function formatCurrency(amount: number): string {
  return (
    '₱' +
    Number(amount || 0).toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  )
}

function formatNumber(num: number): string {
  return Number(num || 0).toLocaleString('en-PH')
}

export function generateInventoryReportHtml(data: InventoryReportTemplateData): string {
  const logoDataUri = getLogoDataUri()

  const formattedStartDate = DateTime.fromISO(data.period.startDate).isValid
    ? DateTime.fromISO(data.period.startDate).toFormat('LLL dd, yyyy')
    : data.period.startDate
  const formattedEndDate = DateTime.fromISO(data.period.endDate).isValid
    ? DateTime.fromISO(data.period.endDate).toFormat('LLL dd, yyyy')
    : data.period.endDate
  const formattedGeneratedAt = DateTime.fromISO(data.period.generatedAt).isValid
    ? DateTime.fromISO(data.period.generatedAt).toFormat('LLL dd, yyyy hh:mm a')
    : DateTime.now().toFormat('LLL dd, yyyy hh:mm a')

  const ledgerRowsHtml = data.ledgerItems
    .map((item, idx) => {
      const isAlt = idx % 2 === 1 ? ' class="row-alt"' : ''
      const statusClass =
        item.status === 'OUT_OF_STOCK'
          ? 'badge badge-danger'
          : item.status === 'CRITICAL'
            ? 'badge badge-warning'
            : item.status === 'LOW_STOCK'
              ? 'badge badge-info'
              : 'badge badge-success'

      return `
      <tr${isAlt}>
        <td class="td-sku font-mono">${item.sku || '—'}</td>
        <td class="td-name">
          <div class="product-name">${item.productName}</div>
          ${item.variationName && item.variationName !== item.productName ? `<div class="variant-name">${item.variationName}</div>` : ''}
        </td>
        <td class="td-cat">${item.categoryName || '—'}</td>
        <td class="td-num">${formatNumber(item.beginningStock)}</td>
        <td class="td-num td-pos">+${formatNumber(item.inflow)}</td>
        <td class="td-num td-neg">-${formatNumber(item.released)}</td>
        <td class="td-num td-pos">+${formatNumber(item.returns)}</td>
        <td class="td-num td-neg">-${formatNumber(item.damaged)}</td>
        <td class="td-num">${item.adjustments >= 0 ? '+' : ''}${formatNumber(item.adjustments)}</td>
        <td class="td-num font-bold">${formatNumber(item.endingStock)}</td>
        <td class="td-num td-rsvd">${formatNumber(item.reserved)}</td>
        <td class="td-num font-bold ${item.available <= 0 ? 'td-neg' : 'td-avail'}">${formatNumber(item.available)}</td>
        <td class="td-status"><span class="${statusClass}">${item.status.replace(/_/g, ' ')}</span></td>
      </tr>
    `
    })
    .join('')

  const damageRowsHtml =
    data.damageBreakdown.length > 0
      ? data.damageBreakdown
          .map(
            (dmg) => `
        <div class="damage-pill">
          <span class="damage-label">${dmg.label || dmg.reason}</span>
          <span class="damage-qty font-bold">${formatNumber(dmg.quantity)} units</span>
        </div>
      `
          )
          .join('')
      : '<div class="damage-none">No damaged items or discrepancy reports logged in this timeframe.</div>'

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <title>Inventory Movement & Audit Report</title>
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
          margin-bottom: 14px;
        }

        .brand-section {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo-img {
          width: 48px;
          height: 48px;
          object-fit: contain;
        }

        .brand-text h1 {
          margin: 0;
          font-size: 18px;
          font-weight: 800;
          color: var(--brand-primary);
          letter-spacing: -0.02em;
          text-transform: uppercase;
        }

        .brand-text p {
          margin: 2px 0 0 0;
          font-size: 10px;
          color: var(--ink-muted);
          font-weight: 500;
        }

        .report-meta {
          text-align: right;
        }

        .report-title {
          font-size: 15px;
          font-weight: 700;
          color: var(--brand);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 4px;
        }

        .meta-line {
          font-size: 10px;
          color: var(--ink-muted);
          margin: 1px 0;
        }

        .meta-line strong {
          color: var(--ink);
        }

        /* KPI Cards Grid */
        .kpi-grid {
          display: grid;
          grid-template-columns: repeat(8, 1fr);
          gap: 8px;
          margin-bottom: 12px;
        }

        .kpi-card {
          background-color: var(--stripe);
          border: 1px solid var(--border);
          border-radius: 4px;
          padding: 6px 8px;
          text-align: center;
        }

        .kpi-card.highlight {
          background-color: #eff6ff;
          border-color: #bfdbfe;
        }

        .kpi-card.success-card {
          background-color: #f0fdf4;
          border-color: #bbf7d0;
        }

        .kpi-card.danger-card {
          background-color: #fef2f2;
          border-color: #fecaca;
        }

        .kpi-label {
          font-size: 8.5px;
          text-transform: uppercase;
          font-weight: 700;
          color: var(--ink-muted);
          margin-bottom: 2px;
          letter-spacing: 0.03em;
        }

        .kpi-value {
          font-size: 13px;
          font-weight: 800;
          color: var(--ink);
        }

        .val-bar {
          display: flex;
          justify-content: flex-start;
          align-items: center;
          gap: 24px;
          background: #f1f5f9;
          border: 1px solid var(--border-light);
          border-left: 4px solid var(--brand-primary);
          border-radius: 4px;
          padding: 8px 14px;
          margin-bottom: 14px;
          font-size: 10.5px;
        }

        .val-item {
          color: var(--ink-muted);
          font-weight: 500;
        }

        .val-item strong {
          color: var(--brand-primary);
          font-size: 12px;
          font-weight: 800;
          margin-left: 4px;
        }

        /* Ledger Table */
        .table-container {
          width: 100%;
          margin-bottom: 16px;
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
          padding: 6px 5px;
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
          padding: 4px 5px;
          border: 1px solid var(--border-light);
          font-size: 9.5px;
          vertical-align: middle;
        }

        .row-alt {
          background-color: var(--stripe);
        }

        .font-mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 9px;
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

        .td-sku {
          white-space: nowrap;
          width: 90px;
        }

        .td-cat {
          width: 90px;
          color: var(--ink-muted);
        }

        .td-num {
          text-align: right;
          white-space: nowrap;
        }

        .td-pos {
          color: var(--success);
          font-weight: 600;
        }

        .td-neg {
          color: var(--danger);
          font-weight: 600;
        }

        .td-rsvd {
          color: var(--warning);
          font-weight: 600;
        }

        .td-avail {
          color: var(--brand-primary);
          font-weight: 700;
        }

        .td-status {
          text-align: center;
          width: 80px;
        }

        .badge {
          display: inline-block;
          font-size: 7.5px;
          font-weight: 700;
          padding: 1px 4px;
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
          font-size: 10px;
          border-top: 2px solid var(--brand-primary);
          border-bottom: 2px solid var(--brand-primary);
        }

        /* Damage Section */
        .damage-section {
          background-color: #fffaf0;
          border: 1px solid #fed7aa;
          border-radius: 4px;
          padding: 8px 12px;
          margin-bottom: 16px;
          page-break-inside: avoid;
        }

        .damage-title {
          font-size: 9.5px;
          font-weight: 700;
          text-transform: uppercase;
          color: #9a3412;
          margin-bottom: 6px;
        }

        .damage-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .damage-pill {
          background-color: #ffffff;
          border: 1px solid #fdba74;
          border-radius: 4px;
          padding: 3px 8px;
          font-size: 9px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }

        .damage-label {
          font-weight: 600;
          color: #7c2d12;
        }

        .damage-qty {
          font-weight: 700;
          color: var(--danger);
        }

        .damage-val {
          color: var(--ink-muted);
          font-size: 8px;
        }

        .damage-none {
          font-size: 9.5px;
          color: var(--ink-muted);
          font-style: italic;
        }

        /* Sign-off Footer */
        .signoff-section {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-top: 20px;
          page-break-inside: avoid;
        }

        .signoff-box {
          border-top: 1px solid var(--ink);
          padding-top: 4px;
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
      </style>
    </head>
    <body>
      <!-- Report Header -->
      <div class="report-header">
        <div class="brand-section">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="Logo" class="logo-img" />` : ''}
          <div class="brand-text">
            <h1>${data.companyName || 'Pentacore'}</h1>
            <p>Warehouse Inventory & Stock Movement Audit</p>
          </div>
        </div>
        <div class="report-meta">
          <div class="report-title">Inventory Movement Report</div>
          <div class="meta-line">Period: <strong>${formattedStartDate} – ${formattedEndDate}</strong></div>
          <div class="meta-line">Warehouse: <strong>${data.warehouse.name}</strong></div>
          <div class="meta-line">Generated: <strong>${formattedGeneratedAt}</strong> by <strong>${data.actor.fullName}</strong></div>
        </div>
      </div>

      <!-- KPI Overview Grid -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Beginning Units</div>
          <div class="kpi-value">${formatNumber(data.kpis.totalBeginningStock)}</div>
        </div>
        <div class="kpi-card success-card">
          <div class="kpi-label">Inbound (PO/Receipt)</div>
          <div class="kpi-value">+${formatNumber(data.kpis.totalInflow)}</div>
        </div>
        <div class="kpi-card highlight">
          <div class="kpi-label">Released (Dispatched)</div>
          <div class="kpi-value">-${formatNumber(data.kpis.totalReleased)}</div>
        </div>
        <div class="kpi-card success-card">
          <div class="kpi-label">Customer Returns</div>
          <div class="kpi-value">+${formatNumber(data.kpis.totalReturns)}</div>
        </div>
        <div class="kpi-card danger-card">
          <div class="kpi-label">Damaged / Loss</div>
          <div class="kpi-value">-${formatNumber(data.kpis.totalDamaged)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Ending Stock</div>
          <div class="kpi-value font-bold">${formatNumber(data.kpis.totalEndingStock)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Reserved (Pending)</div>
          <div class="kpi-value td-rsvd">${formatNumber(data.kpis.totalReserved)}</div>
        </div>
        <div class="kpi-card success-card">
          <div class="kpi-label">Net Available</div>
          <div class="kpi-value td-avail">${formatNumber(data.kpis.totalAvailable)}</div>
        </div>
      </div>

      <!-- Valuation Summary Banner -->
      <div class="val-bar">
        <div class="val-item">Total Inventory Valuation (Retail): <strong>${formatCurrency(data.valuation.totalStockRetailValue)}</strong></div>
      </div>

      <!-- Itemized Ledger Table -->
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product & Variant</th>
              <th>Category</th>
              <th class="th-num">Start</th>
              <th class="th-num">In (+)</th>
              <th class="th-num">Rel (-)</th>
              <th class="th-num">Ret (+)</th>
              <th class="th-num">Dmg (-)</th>
              <th class="th-num">Adj (±)</th>
              <th class="th-num">Ending</th>
              <th class="th-num">Reserved</th>
              <th class="th-num">Available</th>
              <th class="th-center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${ledgerRowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3">TOTALS (${data.ledgerItems.length} Variations)</td>
              <td class="td-num">${formatNumber(data.kpis.totalBeginningStock)}</td>
              <td class="td-num td-pos">+${formatNumber(data.kpis.totalInflow)}</td>
              <td class="td-num td-neg">-${formatNumber(data.kpis.totalReleased)}</td>
              <td class="td-num td-pos">+${formatNumber(data.kpis.totalReturns)}</td>
              <td class="td-num td-neg">-${formatNumber(data.kpis.totalDamaged)}</td>
              <td class="td-num">${data.kpis.totalAdjustments >= 0 ? '+' : ''}${formatNumber(data.kpis.totalAdjustments)}</td>
              <td class="td-num">${formatNumber(data.kpis.totalEndingStock)}</td>
              <td class="td-num td-rsvd">${formatNumber(data.kpis.totalReserved)}</td>
              <td class="td-num td-avail">${formatNumber(data.kpis.totalAvailable)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Damage & Discrepancy Breakdown Section -->
      <div class="damage-section">
        <div class="damage-title">Damage & Discrepancy Incident Breakdown</div>
        <div class="damage-pills">
          ${damageRowsHtml}
        </div>
      </div>

      <!-- Sign-Off & Approvals -->
      <div class="signoff-section">
        <div class="signoff-box">
          <div class="signoff-name">${data.actor.fullName}</div>
          <div class="signoff-role">Created By${data.actor.roleName ? ` (${data.actor.roleName})` : ''}</div>
          <div class="signoff-date">Date: ${DateTime.now().toFormat('yyyy-LL-dd')}</div>
        </div>
        <div class="signoff-box">
          <div class="signoff-name">&nbsp;</div>
          <div class="signoff-role">Warehouse Supervisor</div>
          <div class="signoff-date">Date: ________________________</div>
        </div>
        <div class="signoff-box">
          <div class="signoff-name">Armand De Jesus</div>
          <div class="signoff-role">Owner</div>
          <div class="signoff-date">Date: ________________________</div>
        </div>
      </div>
    </body>
    </html>
  `
}
