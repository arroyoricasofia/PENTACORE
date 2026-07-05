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

function parseAmount(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  const amount = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(amount) ? amount : 0
}

function formatAmount(value: number): string {
  return value.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function generateSalesInvoiceHtml(order: CustomerOrder): string {
  const customer = order.customer
  const profile = customer?.customerProfile
  const logoDataUri = getLogoDataUri()

  const invoiceNumber =
    (order as any).invoiceNumber ||
    (order as any).invoiceNo ||
    String(order.trackingIdNumber || '').padStart(7, '0')
  const issuedDate = order.createdAt
    ? DateTime.fromISO(order.createdAt.toString()).toFormat('MM/dd/yyyy')
    : DateTime.now().toFormat('MM/dd/yyyy')
  const registeredName = escapeHtml(
    (profile?.companyName || (customer ? `${customer.firstName} ${customer.lastName}`.trim() : ''))
      .trim()
      .toUpperCase()
  )
  const businessAddress = escapeHtml((order.billingAddress || order.shippingAddress || '').trim())
  const customerTin = escapeHtml(((customer as any)?.tin || (profile as any)?.tin || '').trim())

  const subtotal = parseAmount(order.subtotal)
  const discountTotal = parseAmount(order.discountTotal)
  const shippingAmount = parseAmount(order.shippingAmount)
  const totalAmountDue = parseAmount(order.totalAmount)
  const totalSalesVatInclusive = subtotal + shippingAmount
  const vatAmount =
    order.vatAmount && parseAmount(order.vatAmount) > 0
      ? parseAmount(order.vatAmount)
      : (totalSalesVatInclusive / 1.12) * 0.12
  const amountNetOfVat = totalSalesVatInclusive - vatAmount

  const items = order.items || []
  const MIN_ROWS = 5
  const itemRowsHtml = items
    .map((item) => {
      const itemAny = item as any
      const name = escapeHtml(itemAny.variation?.product?.name || itemAny.variation?.name || '')
      const quantity = item.quantity || ''
      const unitPrice = parseAmount(itemAny.unitPrice)
      const lineTotal = parseAmount(itemAny.totalAmount)

      return `
        <tr>
          <td class="cell-center">${quantity}</td>
          <td>${name}</td>
          <td class="cell-right">${formatAmount(unitPrice)}</td>
          <td class="cell-right">${formatAmount(lineTotal)}</td>
        </tr>`
    })
    .join('')

  const emptyRowsHtml = Array.from({ length: Math.max(0, MIN_ROWS - items.length) })
    .map(
      () => `
        <tr>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
        </tr>`
    )
    .join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
    @page {
      size: 11cm 15cm;
      margin: 0;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background: #fff;
      color: #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.18;
    }

    .invoice-page {
      width: 644px;
      min-height: 848px;
      margin: 0 auto;
      padding-top: 46px;
      position: relative;
    }

    .company-header {
      align-items: flex-start;
      display: flex;
      margin-left: 79px;
    }

    .logo {
      height: 74px;
      object-fit: contain;
      width: 75px;
    }

    .company-copy {
      margin-left: 15px;
      margin-top: 4px;
      width: 380px;
    }

    .company-name {
      font-size: 16px;
      font-weight: 700;
      line-height: 1.15;
      margin-bottom: 3px;
      white-space: nowrap;
    }

    .company-address {
      font-size: 12px;
      line-height: 1.28;
    }

    .invoice-title-row {
      align-items: center;
      display: flex;
      margin-left: 85px;
      margin-top: 27px;
      width: 410px;
    }

    .invoice-title {
      font-size: 18px;
      font-weight: 700;
      width: 270px;
    }

    .invoice-number {
      color: red;
      font-size: 18px;
      font-weight: 400;
      white-space: nowrap;
    }

    .date-row {
      align-items: flex-end;
      display: flex;
      font-size: 13px;
      justify-content: flex-end;
      margin-left: 395px;
      margin-top: 23px;
      width: 148px;
    }

    .date-line {
      border-bottom: 1px solid #000;
      flex: 1;
      height: 15px;
      margin-left: 3px;
      text-align: center;
    }

    .sold-box {
      border: 1px solid #000;
      min-height: 78px;
      margin-left: 73px;
      margin-top: 12px;
      padding: 8px 10px;
      width: 497px;
    }

    .sold-title {
      font-weight: 700;
      margin-bottom: 8px;
    }

    .sold-line {
      align-items: flex-start;
      display: flex;
      font-size: 12px;
      margin-bottom: 8px;
    }

    .line-value {
      border-bottom: 1px solid #000;
      display: inline-block;
      margin-left: 2px;
      padding: 0 4px 1px;
    }

    .registered-line {
      width: 175px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      height: 15px;
    }

    .tin-label {
      margin-left: 28px;
    }

    .tin-line {
      width: 115px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      height: 15px;
    }

    .address-line {
      flex: 1;
      height: auto;
      min-height: 15px;
      word-break: break-word;
    }

    table {
      border-collapse: collapse;
    }

    .items-table {
      margin-left: 73px;
      margin-top: 20px;
      table-layout: fixed;
      width: 497px;
    }

    .items-table th,
    .items-table td {
      border: 1px solid #000;
      font-size: 12px;
      height: 21px;
      padding: 2px 5px;
    }

    .items-table th {
      font-weight: 700;
      height: 19px;
      text-align: center;
    }

    .col-qty {
      width: 47px;
    }

    .col-desc {
      width: 280px;
    }

    .col-price {
      width: 90px;
    }

    .col-amount {
      width: 80px;
    }

    .cell-center {
      text-align: center;
    }

    .cell-right {
      text-align: right;
    }

    .tax-section {
      align-items: flex-start;
      display: flex;
      gap: 40px;
      margin-left: 74px;
      margin-top: 15px;
      width: 495px;
    }

    .vat-table {
      table-layout: fixed;
      width: 205px;
    }

    .totals-table {
      table-layout: fixed;
      width: 250px;
    }

    .vat-table td,
    .totals-table td {
      border: 1px solid #000;
      font-size: 12px;
      height: 16px;
      padding: 1px 7px;
      vertical-align: middle;
    }

    .vat-label {
      text-align: right;
      width: 115px;
    }

    .vat-value {
      width: 90px;
    }

    .total-label {
      text-align: right;
      width: 170px;
    }

    .total-value {
      text-align: right;
      width: 80px;
    }

    .total-due {
      font-weight: 700;
      text-align: center;
    }

    .sc-section {
      display: flex;
      margin-left: 309px;
      margin-top: 15px;
      width: 260px;
    }

    .sc-labels {
      font-size: 12px;
      line-height: 1.28;
      text-align: right;
      width: 142px;
    }

    .sc-boxes {
      width: 118px;
    }

    .sc-box {
      border: 1px solid #000;
      height: 32px;
      width: 118px;
    }

    .sc-box + .sc-box {
      border-top: 0;
    }

    .footer {
      bottom: 47px;
      display: flex;
      font-size: 10px;
      left: 73px;
      position: absolute;
      width: 496px;
    }

    .footer-left {
      width: 205px;
    }

    .footer-right {
      margin-left: 0;
      width: 245px;
    }
  </style>
</head>
<body>
  <div class="invoice-page">
    <div class="company-header">
      ${logoDataUri ? `<img class="logo" src="${logoDataUri}" alt="Pentacore">` : '<div class="logo"></div>'}
      <div class="company-copy">
        <div class="company-name">PENTACORE SUPPLIES CONSTRUCTION CORPORATION</div>
        <div class="company-address">Room 402A 4F ECDRC Condominium Talumpong St. Brgy. Barangka Drive</div>
        <div class="company-address">Mandaluyong City, Metro Manila, Philippines, 1550</div>
        <div class="company-address">VAT REG TIN</div>
      </div>
    </div>

    <div class="invoice-title-row">
      <div class="invoice-title">SALES INVOICE</div>
      <div class="invoice-number">Invoice No. ${escapeHtml(invoiceNumber)}</div>
    </div>

    <div class="date-row">
      <span>Date:</span>
      <span class="date-line">${escapeHtml(issuedDate)}</span>
    </div>

    <div class="sold-box">
      <div class="sold-title">Sold To</div>
      <div class="sold-line">
        <span>Registered Name:</span>
        <span class="line-value registered-line">${registeredName}</span>
        <span class="tin-label">TIN:</span>
        <span class="line-value tin-line">${customerTin}</span>
      </div>
      <div class="sold-line">
        <span>Business Address:</span>
        <span class="line-value address-line">${businessAddress}</span>
      </div>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th class="col-qty">QTY</th>
          <th class="col-desc">ITEM DESCRIPTION</th>
          <th class="col-price">UNIT PRICE</th>
          <th class="col-amount">AMOUNT</th>
        </tr>
      </thead>
      <tbody>
        ${itemRowsHtml}
        ${emptyRowsHtml}
      </tbody>
    </table>

    <div class="tax-section">
      <table class="vat-table">
        <tr>
          <td class="vat-label">VATable Sales</td>
          <td class="vat-value cell-right">${formatAmount(amountNetOfVat)}</td>
        </tr>
        <tr>
          <td class="vat-label">VAT</td>
          <td class="vat-value cell-right">${formatAmount(vatAmount)}</td>
        </tr>
        <tr>
          <td class="vat-label">Zero-Rated Sales</td>
          <td class="vat-value"></td>
        </tr>
        <tr>
          <td class="vat-label">VAT-Exempt Sales</td>
          <td class="vat-value"></td>
        </tr>
      </table>

      <table class="totals-table">
        <tr>
          <td class="total-label">Total Sales (VAT inclusive)</td>
          <td class="total-value">${formatAmount(totalSalesVatInclusive)}</td>
        </tr>
        <tr>
          <td class="total-label">Less: VAT</td>
          <td class="total-value">${formatAmount(vatAmount)}</td>
        </tr>
        <tr>
          <td class="total-label">Amount: Net of VAT</td>
          <td class="total-value">${formatAmount(amountNetOfVat)}</td>
        </tr>
        <tr>
          <td class="total-label">Less: Discount<br>[SC/PWD/NAAC/MOV/SP]</td>
          <td class="total-value">${discountTotal > 0 ? formatAmount(discountTotal) : ''}</td>
        </tr>
        <tr>
          <td class="total-label">Add: VAT</td>
          <td class="total-value">${formatAmount(vatAmount)}</td>
        </tr>
        <tr>
          <td class="total-due">TOTAL AMOUNT DUE</td>
          <td class="total-value"><strong>${formatAmount(totalAmountDue)}</strong></td>
        </tr>
      </table>
    </div>

    <div class="sc-section">
      <div class="sc-labels">
        <div>SC/PWD/NAAC/MOV/Solo</div>
        <div>Parent ID No.:</div>
        <div>SC/PWD/NAAC/MOV/</div>
        <div>Signature:</div>
      </div>
      <div class="sc-boxes">
        <div class="sc-box"></div>
        <div class="sc-box"></div>
      </div>
    </div>

    <div class="footer">
      <div class="footer-left">DATE ISSUED:</div>
      <div class="footer-right">
        <div>BIR AUTHORITY TO PRINT NO.:</div>
        <div>DATE ISSUED:</div>
        <div>APPROVED SERIES:</div>
      </div>
    </div>
  </div>
</body>
</html>`
}
