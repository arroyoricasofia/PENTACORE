import { DateTime } from 'luxon'
import type CustomerOrder from '#models/customer_order'

export function generateQuotationHtml(order: CustomerOrder): string {
  const customer = order.customer
  const profile = customer?.customerProfile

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
  const isDelivery =
    order.shippingMethod === 'delivery' || order.shippingMethod === 'COMPANY_DELIVERY'

  let itemRowsHtml = items
    .map((item) => {
      const name = (item as any).variation?.product?.name || (item as any).variation?.name || 'N/A'
      const measurement = (item as any).variation?.product?.measurement || 'pcs'
      const qty = item.quantity || 0
      const unitPrice = Number.parseFloat((item as any).unitPrice || '0')
      const discountItem = Number.parseFloat((item as any).discountTotal || '0')
      const lineTotal = Number.parseFloat((item as any).totalAmount || '0')

      return `
      <tr>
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

  if (isDelivery && shippingAmount >= 0) {
    itemRowsHtml += `
      <tr>
        <td class="cell-center">1</td>
        <td class="cell-center">lot</td>
        <td>COMPANY DELIVERY</td>
        <td class="cell-right">${fmt(shippingAmount)}</td>
        <td class="cell-center"></td>
        <td class="cell-right">-</td>
        <td class="cell-right">${fmt(shippingAmount)}</td>
      </tr>`
  }

  const listLength = items.length + (isDelivery ? 1 : 0)
  const emptyCount = Math.max(0, MIN_ROWS - listLength)
  const emptyRowsHtml = Array.from({ length: emptyCount })
    .map(
      () => `
      <tr>
        <td class="cell-center"></td>
        <td class="cell-center"></td>
        <td></td>
        <td class="cell-right">-</td>
        <td class="cell-center"></td>
        <td class="cell-right"></td>
        <td class="cell-right"></td>
      </tr>`
    )
    .join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 15mm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Arial, sans-serif;
      font-size: 10px;
      color: #000;
      line-height: 1.35;
    }
    .header {
      text-align: center;
      margin-bottom: 6px;
    }
    .header h1 {
      font-size: 18px;
      font-weight: bold;
      letter-spacing: 1px;
    }
    .header h2 {
      font-size: 11px;
      font-weight: bold;
      letter-spacing: 3px;
    }
    .info-section {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
      line-height: 1.6;
    }
    .info-left { width: 65%; }
    .info-right { width: 35%; text-align: right; font-weight: bold; }
    .text-red { color: red; }
    .font-bold { font-weight: bold; }
    .new-badge {
      color: red;
      font-weight: bold;
      display: inline-block;
      margin-right: 6px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 4px;
      font-size: 9.5px;
    }
    th, td {
      border: 1px solid #000;
      padding: 3px 5px;
    }
    th {
      font-weight: bold;
      text-align: center;
      background: #fff;
      font-size: 9px;
    }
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
      margin-top: 4px;
    }
    .remarks-side { flex: 1; font-size: 9px; }
    .totals-side { width: 260px; font-size: 9px; }
    .remarks-side p { margin-bottom: 3px; }
    .remarks-side .notice { color: red; font-weight: bold; margin-bottom: 2px; }
    .remarks-side .bank-detail { margin-left: 10px; }
    .remarks-side .highlight { color: red; font-weight: bold; }

    .totals-table { width: 100%; border-collapse: collapse; }
    .totals-table td { padding: 2px 5px; border: none; }
    .totals-table .label-cell { text-align: right; font-weight: bold; padding-right: 8px; }
    .totals-table .val-cell   { text-align: right; width: 80px; border-bottom: 1px solid #000; }
    .totals-table .grand { color: red; font-weight: bold; }
    .totals-table .red-label { color: red; font-weight: bold; }

    .terms-section { font-size: 8.5px; margin-top: 8px; line-height: 1.5; }
    .terms-section p { margin-bottom: 2px; }

    .footer {
      display: flex;
      justify-content: space-between;
      margin-top: 18px;
      text-align: center;
    }
    .sig-block { width: 30%; }
    .sig-name  { font-weight: bold; color: red; min-height: 18px; margin-bottom: 2px; font-size: 10px; }
    .sig-label { font-weight: bold; font-size: 9px; border-top: 1px solid #000; padding-top: 2px; }
    .sig-blue  { color: blue; }
  </style>
</head>
<body>

  <div class="header">
    <h1>PentaCore</h1>
    <h2>QUOTATION</h2>
  </div>

  <div class="info-section">
    <div class="info-left">
      <div class="font-bold">${dateStr}</div>
      <div><span class="new-badge">NEW</span><strong style="font-size:11px">PENTACORE</strong></div>
      ${companyName ? `<div class="font-bold">${companyName}</div>` : ''}
      <div class="font-bold">${clientName}</div>
      ${phone ? `<div class="font-bold">${phone}</div>` : ''}
      ${address ? `<div class="font-bold">${address}</div>` : ''}
    </div>
    <div class="info-right">
      <div>${trackingId}</div>
      <div>SALES MANAGER:</div>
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
        <tr>
          <td class="label-cell">ADVANCE PAYMENT</td>
          <td class="val-cell">-</td>
        </tr>
        <tr>
          <td class="label-cell">VAT INCLUSIVE</td>
          <td class="val-cell">${fmt(vatAmount)}</td>
        </tr>
        <tr>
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
    <p>Very Truly Yours,</p>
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
      <div class="sig-name text-red">&nbsp;</div>
      <div class="sig-label">SALES MANAGER:</div>
    </div>
    <div class="sig-block">
      <div class="sig-name sig-blue">Sir NIK/ADJ</div>
      <div class="sig-label">Approved by:</div>
    </div>
    <div class="sig-block">
      <div class="sig-name text-red">${clientName}</div>
      <div class="sig-label">CONFORME</div>
    </div>
  </div>

</body>
</html>`
}
