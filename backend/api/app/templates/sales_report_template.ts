import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DateTime } from 'luxon'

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
    join(process.cwd(), 'uploads/brand/pentacore-icon-white-3x.png'),
    join(process.cwd(), '..', 'frontend/apps/portal/public/pentacore-icon-white-hq.png'),
    join(process.cwd(), '..', '..', 'frontend/apps/portal/public/pentacore-icon-white-hq.png'),
  ]

  const resolvedPath = candidates.find((candidate) => existsSync(candidate))
  cachedLogoDataUri = resolvedPath
    ? `data:image/png;base64,${readFileSync(resolvedPath).toString('base64')}`
    : ''

  return cachedLogoDataUri
}

export interface SalesReportLedgerItem {
  sku: string
  variantName: string
  isDiscounted: boolean
  unitsSold: number
  sellingPrice: number
  discounts: number
  grossRevenue: number
  netRevenue: number
  buyingPrice: number
  cogs: number
  grossProfit: number
  grossMargin: number | null
  markup: number | null
}

export interface SalesReportKpiTotals {
  totalUnitsSold: number
  avgSellingPrice: number
  totalGrossRevenue: number
  totalDiscounts: number
  totalNetRevenue: number
  avgBuyingPrice: number
  totalCogs: number
  totalGrossProfit: number
  grossMarginPct: number | null
  markupPct: number | null
}

export interface SalesReportReconciliation {
  beginningInventory: number
  purchases: number
  goodsAvailableForSale: number
  cogs: number
  endingInventory: number
  averageInventory: number
  inventoryTurnover: number
  daysInventoryOutstanding: number
  periodDays: number
}

export interface SalesReportTemplateData {
  companyName?: string
  logoDataUri?: string
  reportPeriodText: string
  dateRangeSubtitle: string
  warehouseName: string
  generatedAtIso: string
  actor: {
    fullName: string
    roleName?: string
  }
  kpis: SalesReportKpiTotals
  ledgerItems: SalesReportLedgerItem[]
  reconciliation: SalesReportReconciliation
}

function formatCurrency(amount: number): string {
  const isNegative = amount < 0
  const absFormatted = Math.abs(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${isNegative ? '-' : ''}₱ ${absFormatted}`
}

function formatNumber(qty: number): string {
  return Number(qty || 0).toLocaleString('en-PH')
}

function formatPct(pct: number | null): string {
  if (pct === null || Number.isNaN(pct)) return 'N/A'
  return `${pct.toFixed(2)}%`
}

export function generateSalesReportHtml(data: SalesReportTemplateData): string {
  const logoDataUri = data.logoDataUri || getLogoDataUri()
  const generatedDateTime = DateTime.fromISO(data.generatedAtIso)
  const formattedGeneratedAt = generatedDateTime.isValid
    ? generatedDateTime.toFormat('LLL dd, yyyy hh:mm a')
    : DateTime.now().toFormat('LLL dd, yyyy hh:mm a')

  const ledgerRowsHtml = data.ledgerItems
    .map((item) => {
      return `
        <tr>
          <td class="item-cell">
            <div class="variant-name">${item.variantName}</div>
            <div class="variant-sku"><code>${item.sku}</code></div>
          </td>
          <td class="td-num">${formatNumber(item.unitsSold)}</td>
          <td class="td-num">${formatCurrency(item.sellingPrice)}</td>
          <td class="td-num">${item.discounts > 0 ? formatCurrency(item.discounts) : '—'}</td>
          <td class="td-num">${formatCurrency(item.grossRevenue)}</td>
          <td class="td-num"><strong>${formatCurrency(item.netRevenue)}</strong></td>
          <td class="td-num">${formatCurrency(item.buyingPrice)}</td>
          <td class="td-num">${formatCurrency(item.cogs)}</td>
          <td class="td-num"><strong>${formatCurrency(item.grossProfit)}</strong></td>
          <td class="td-num"><strong>${formatPct(item.grossMargin)}</strong></td>
          <td class="td-num">${formatPct(item.markup)}</td>
        </tr>
      `
    })
    .join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Sales &amp; Profitability Operational Report</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm;
    }

    :root {
      --brand-primary: #0284c7;
      --brand-primary-dark: #0369a1;
      --brand-dark: #0f172a;
      --ink: #0f172a;
      --ink-light: #334155;
      --ink-muted: #64748b;
      --border: #cbd5e1;
      --border-light: #e2e8f0;
      --surface: #ffffff;
      --surface-subtle: #f8fafc;
      --surface-zebra: #f1f5f9;
      --success: #16a34a;
      --danger: #dc2626;
      --warning: #d97706;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 9px;
      line-height: 1.35;
      color: var(--ink);
      background-color: var(--surface);
    }

    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid var(--brand-primary);
      padding-bottom: 10px;
      margin-bottom: 12px;
    }

    .header-left-col {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .brand-section {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .logo-badge {
      width: 44px;
      height: 44px;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .logo-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .brand-text h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 800;
      color: var(--brand-primary);
      letter-spacing: -0.02em;
      text-transform: uppercase;
      line-height: 1.1;
    }

    .brand-text p {
      margin: 2px 0 0 0;
      font-size: 10px;
      color: var(--ink-light);
      font-weight: 600;
    }

    .report-meta-left {
      display: flex;
      flex-direction: column;
      gap: 3px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-left: 4px solid var(--brand-primary);
      border-radius: 4px;
      padding: 6px 12px;
      min-width: 380px;
    }

    .meta-line {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 10.5px;
      line-height: 1.4;
      color: var(--ink);
    }

    .meta-label {
      font-weight: 700;
      color: var(--ink-muted);
      min-width: 110px;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .meta-value {
      font-weight: 600;
      color: var(--ink);
    }

    .report-title-badge {
      background: var(--brand-primary);
      color: #ffffff;
      padding: 6px 14px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 6px;
      display: inline-block;
      text-align: right;
    }

    .report-period-text {
      font-size: 11px;
      font-weight: 700;
      color: var(--ink-light);
      text-align: right;
    }

    .report-meta-right {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }

    /* Executive KPI Grid */
    .section-title {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--brand-primary-dark);
      margin: 12px 0 6px 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 6px;
      margin-bottom: 12px;
    }

    .kpi-card {
      background: var(--surface-subtle);
      border: 1px solid var(--border-light);
      border-radius: 4px;
      padding: 6px 8px;
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .kpi-label {
      font-size: 8px;
      font-weight: 700;
      color: var(--ink-muted);
      text-transform: uppercase;
      margin-bottom: 2px;
      white-space: nowrap;
    }

    .kpi-val {
      font-size: 11px;
      font-weight: 800;
      color: var(--ink);
    }

    /* Itemized Table */
    .table-container {
      width: 100%;
      margin-bottom: 14px;
      border: 1px solid var(--border);
      border-radius: 4px;
      overflow: hidden;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5px;
    }

    th {
      background-color: #0f172a;
      color: #ffffff;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 6px 5px;
      text-align: left;
      font-size: 8px;
      border: none;
    }

    th.th-num, td.td-num {
      text-align: right;
    }

    td {
      padding: 5px;
      border-bottom: 1px solid var(--border-light);
      vertical-align: middle;
    }

    tr:nth-child(even) td {
      background-color: var(--surface-zebra);
    }

    .item-cell {
      max-width: 230px;
      word-break: break-word;
      line-height: 1.35;
    }

    .variant-name {
      font-weight: 600;
      color: var(--ink);
      font-size: 8.5px;
    }

    .variant-sku {
      margin-top: 2px;
    }

    .variant-sku code {
      background: #e2e8f0;
      color: #334155;
      padding: 1px 4px;
      border-radius: 3px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 7.5px;
      font-weight: 600;
    }

    tfoot tr td {
      background-color: #e2e8f0 !important;
      font-weight: 800;
      border-top: 2px solid #64748b;
      border-bottom: 2px solid #64748b;
      padding: 6px 5px;
      font-size: 8.5px;
    }

    /* Inventory Reconciliation Section */
    .reconciliation-card {
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-left: 4px solid var(--brand-primary);
      border-radius: 4px;
      padding: 10px 14px;
      margin-top: 14px;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }

    .reconciliation-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
      margin-top: 4px;
    }

    .reconciliation-table td {
      padding: 4px 8px;
      border-bottom: 1px solid var(--border-light);
    }

    .reconciliation-table tr.divider-row td {
      border-bottom: 1px dashed var(--border);
      padding: 2px 0;
    }

    .reconciliation-table tr.total-row td {
      font-weight: 800;
      background-color: #f1f5f9;
      border-top: 1px solid #94a3b8;
      border-bottom: 1px solid #94a3b8;
      font-size: 9.5px;
    }

    .reconciliation-metrics-row td {
      background-color: #e0f2fe !important;
      font-weight: 700;
      padding: 6px 8px;
      color: #0369a1;
      border-top: 1px solid #bae6fd;
    }

    /* Sign-Off Block */
    .signoff-section {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 28px;
      margin-top: 24px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }

    .signoff-box {
      border-top: 1px solid var(--ink);
      padding-top: 6px;
      text-align: center;
    }

    .signoff-name {
      font-weight: 700;
      font-size: 9.5px;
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
      margin-top: 10px;
      padding-top: 6px;
      border-top: 1px solid var(--border-light);
      font-size: 8px;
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
          ${logoDataUri ? `<img src="${logoDataUri}" alt="Pentacore Logo" class="logo-img" />` : ''}
        </div>
        <div class="brand-text">
          <h1>${data.companyName || 'Pentacore Trading &amp; Supply Corp.'}</h1>
          <p>Sales &amp; Profitability Operational Report</p>
        </div>
      </div>

      <div class="report-meta-left">
        <div class="meta-line">
          <span class="meta-label">Warehouse:</span>
          <span class="meta-value">${data.warehouseName}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Reporting Period:</span>
          <span class="meta-value">${data.reportPeriodText} (${data.dateRangeSubtitle})</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Generated At:</span>
          <span class="meta-value">${formattedGeneratedAt}</span>
        </div>
        <div class="meta-line">
          <span class="meta-label">Generated By:</span>
          <span class="meta-value">${data.actor.fullName}${data.actor.roleName ? ` (${data.actor.roleName})` : ''}</span>
        </div>
      </div>
    </div>

    <div class="report-meta-right">
      <div class="report-title-badge">Sales &amp; Profitability</div>
      <div class="report-period-text">Period: ${data.reportPeriodText}</div>
    </div>
  </div>

  <!-- Executive KPI Summary Cards -->
  <div class="section-title">Executive KPI Summary Cards</div>
  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">Units Sold</div>
      <div class="kpi-val">${formatNumber(data.kpis.totalUnitsSold)} u</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Avg Selling Price</div>
      <div class="kpi-val">${formatCurrency(data.kpis.avgSellingPrice)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Gross Revenue</div>
      <div class="kpi-val">${formatCurrency(data.kpis.totalGrossRevenue)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Discounts Granted</div>
      <div class="kpi-val">${formatCurrency(data.kpis.totalDiscounts)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Net Revenue</div>
      <div class="kpi-val">${formatCurrency(data.kpis.totalNetRevenue)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Total COGS</div>
      <div class="kpi-val">${formatCurrency(data.kpis.totalCogs)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Gross Profit</div>
      <div class="kpi-val">${formatCurrency(data.kpis.totalGrossProfit)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Gross Margin</div>
      <div class="kpi-val">${formatPct(data.kpis.grossMarginPct)}</div>
    </div>
  </div>

  <!-- Itemized Sales Profitability Ledger -->
  <div class="section-title">Itemized Sales Profitability Ledger</div>
  <div class="table-container">
    <table>
      <thead>
        <tr>
          <th style="min-width: 170px;">Variant &amp; SKU</th>
          <th class="th-num">Units</th>
          <th class="th-num">Sell Price</th>
          <th class="th-num">Discounts</th>
          <th class="th-num">Gross Rev</th>
          <th class="th-num">Net Rev</th>
          <th class="th-num">Buy Price</th>
          <th class="th-num">COGS</th>
          <th class="th-num">Gross Profit</th>
          <th class="th-num">Margin</th>
          <th class="th-num">Markup</th>
        </tr>
      </thead>
      <tbody>
        ${ledgerRowsHtml}
      </tbody>
      <tfoot>
        <tr>
          <td>
            <div style="font-weight: 800;">TOTAL</div>
            <div style="font-size: 7.5px; color: var(--ink-muted); font-weight: 500;">Warehouse Summary Totals (${data.ledgerItems.length} items)</div>
          </td>
          <td class="td-num">${formatNumber(data.kpis.totalUnitsSold)}</td>
          <td class="td-num">${formatCurrency(data.kpis.avgSellingPrice)}</td>
          <td class="td-num">${formatCurrency(data.kpis.totalDiscounts)}</td>
          <td class="td-num">${formatCurrency(data.kpis.totalGrossRevenue)}</td>
          <td class="td-num">${formatCurrency(data.kpis.totalNetRevenue)}</td>
          <td class="td-num">${formatCurrency(data.kpis.avgBuyingPrice)}</td>
          <td class="td-num">${formatCurrency(data.kpis.totalCogs)}</td>
          <td class="td-num"><strong>${formatCurrency(data.kpis.totalGrossProfit)}</strong></td>
          <td class="td-num">${formatPct(data.kpis.grossMarginPct)}</td>
          <td class="td-num">${formatPct(data.kpis.markupPct)}</td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Inventory Reconciliation Section -->
  <div class="reconciliation-card">
    <div class="section-title" style="margin-top: 0; margin-bottom: 6px;">Inventory Reconciliation</div>
    <table class="reconciliation-table">
      <thead>
        <tr>
          <th style="background: #334155; text-align: left; width: 65%;">Component</th>
          <th style="background: #334155; text-align: right; width: 35%;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding-left: 12px; font-weight: 500;">Beginning Inventory</td>
          <td style="text-align: right; font-weight: 600;">${formatCurrency(data.reconciliation.beginningInventory)}</td>
        </tr>
        <tr>
          <td style="padding-left: 12px; font-weight: 500;"><strong>+ Purchases</strong></td>
          <td style="text-align: right; font-weight: 600;">+ ${formatCurrency(data.reconciliation.purchases)}</td>
        </tr>
        <tr class="divider-row"><td colspan="2"></td></tr>
        <tr>
          <td style="padding-left: 12px; font-weight: 600;">Goods Available for Sale</td>
          <td style="text-align: right; font-weight: 700;">${formatCurrency(data.reconciliation.goodsAvailableForSale)}</td>
        </tr>
        <tr>
          <td style="padding-left: 12px; font-weight: 500;"><strong>- COGS</strong></td>
          <td style="text-align: right; font-weight: 600;">- ${formatCurrency(data.reconciliation.cogs)}</td>
        </tr>
        <tr class="divider-row"><td colspan="2"></td></tr>
        <tr class="total-row">
          <td style="padding-left: 12px;"><strong>= Ending Inventory</strong></td>
          <td style="text-align: right;"><strong>= ${formatCurrency(data.reconciliation.endingInventory)}</strong></td>
        </tr>
        <tr class="reconciliation-metrics-row">
          <td colspan="2" style="font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.03em;">
            Efficiency Metrics (Based on Average Inventory: ${formatCurrency(data.reconciliation.averageInventory)})
          </td>
        </tr>
        <tr>
          <td style="padding-left: 12px; font-weight: 500;">Inventory Turnover</td>
          <td style="text-align: right; font-weight: 700;">${data.reconciliation.inventoryTurnover.toFixed(2)} x</td>
        </tr>
        <tr>
          <td style="padding-left: 12px; font-weight: 500;">Days Inventory Outstanding (DIO)</td>
          <td style="text-align: right; font-weight: 700;">${data.reconciliation.daysInventoryOutstanding.toFixed(1)} days</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Sign-Off & Approvals -->
  <div class="signoff-section">
    <div class="signoff-box">
      <div class="signoff-name">${data.actor.fullName}</div>
      <div class="signoff-role">PREPARED BY${data.actor.roleName ? ` (${data.actor.roleName})` : ''}</div>
      <div class="signoff-date">Date: ${DateTime.now().toFormat('yyyy-LL-dd')}</div>
    </div>
    <div class="signoff-box">
      <div class="signoff-name">&nbsp;</div>
      <div class="signoff-role">REVIEWED BY: Warehouse Supervisor</div>
      <div class="signoff-date">Date: ________________________</div>
    </div>
    <div class="signoff-box">
      <div class="signoff-name">Armand De Jesus</div>
      <div class="signoff-role">APPROVED BY: Chief Executive Officer (CEO)</div>
      <div class="signoff-date">Date: ________________________</div>
    </div>
  </div>

  <div class="page-footer-note">
    Generated by: <strong>${data.actor.fullName}</strong>${data.actor.roleName ? ` (${data.actor.roleName})` : ''} &nbsp;|&nbsp; ${formattedGeneratedAt}
  </div>

</body>
</html>`
}
