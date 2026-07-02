import { DateTime } from 'luxon'
import type ReleaseForm from '#models/release_form'

export function generateReleaseFormHtml(releaseForm: ReleaseForm): string {
  const order = releaseForm.customerOrder
  const customerUser = order.customer
  const customerName = customerUser
    ? `${customerUser.firstName} ${customerUser.lastName}`.trim().toUpperCase()
    : 'GUEST CUSTOMER'

  const phone = order.customerPhone || ''
  const address = order.shippingAddress || ''
  const orderDate = order.createdAt ? order.createdAt.toFormat('d-MMM-yy').toUpperCase() : ''
  const dateToday = DateTime.now().toFormat('d-MMM-yy').toUpperCase()

  const encoderName = releaseForm.releaser
    ? `${releaseForm.releaser.firstName} ${releaseForm.releaser.lastName}`.trim().toUpperCase()
    : ''
  const checkerName = releaseForm.checker
    ? `${releaseForm.checker.firstName} ${releaseForm.checker.lastName}`.trim().toUpperCase()
    : ''

  const itemsHtml = releaseForm.items
    .map(
      (item) => `
    <tr>
      <td class="td-qty">${item.quantity}</td>
      <td class="td-unit">${(item as any).orderItem?.variation?.product?.measurement || 'pcs'}</td>
      <td>${(item as any).orderItem?.variation?.name || 'Unknown Item'}</td>
    </tr>
  `
    )
    .join('')

  const emptyRowsCount = Math.max(0, 10 - releaseForm.items.length)
  const emptyRowsHtml = Array.from({ length: emptyRowsCount })
    .map(
      () => `
    <tr>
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
        @page {
          size: landscape;
          margin: 15mm;
        }
        body {
          font-family: Arial, sans-serif;
          font-size: 13px;
          margin: 0;
          padding: 0;
          color: black;
        }
        .header {
          text-align: center;
          margin-bottom: 20px;
        }
        .header h1 {
          margin: 0;
          font-size: 20px;
          font-weight: bold;
        }
        .header h2 {
          margin: 5px 0;
          font-size: 14px;
          font-weight: bold;
        }
        .info-section {
          display: flex;
          justify-content: space-between;
          margin-bottom: 10px;
          line-height: 1.6;
        }
        .info-left {
          width: 50%;
        }
        .info-right {
          width: 50%;
          text-align: right;
          font-weight: bold;
        }
        .text-red {
          color: red;
        }
        .text-blue {
          color: blue;
        }
        .font-bold {
          font-weight: bold;
        }
        .status-new {
          color: red;
          font-weight: bold;
          margin-right: 20px;
          display: inline-block;
          width: 40px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }
        th, td {
          border: 1px solid black;
          padding: 6px 8px;
          text-align: left;
        }
        th {
          font-weight: bold;
          text-align: center;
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
          margin-top: 30px;
          text-align: center;
        }
        .signature-block {
          width: 30%;
          break-inside: avoid;
        }
        .signature-name {
          font-weight: bold;
          margin-bottom: 10px;
          min-height: 20px;
          text-transform: uppercase;
        }
        .signature-title {
          font-weight: bold;
          color: black;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>PentaCore</h1>
        <h2>RELEASE FORM</h2>
      </div>

      <div class="info-section">
        <div class="info-left">
           <div class="font-bold">${orderDate}</div>
           <div><span class="status-new">NEW</span> <strong style="font-size: 14px;">PENTACORE</strong></div>
           <div class="font-bold">${customerName}</div>
           <div class="font-bold">${phone}</div>
           <div class="font-bold">${address}</div>
        </div>
        <div class="info-right">
           <div class="text-red">${dateToday}</div>
           <div class="text-red">RF# ${releaseForm.releaseName}</div>
           <div class="text-blue">PO# ${order.trackingIdNumber}</div>
<!--           <div>ADJ</div>-->
<!--           <div>SALES MANAGER:</div>-->
           <div class="text-red" style="font-size: 11px;">Pentacore System</div>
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
          <div class="signature-name text-blue">${checkerName}</div>
          <div class="signature-title">Check by</div>
        </div>
        <div class="signature-block">
          <div class="signature-name text-red">${encoderName}</div>
          <div class="signature-title">Prepared by</div>
        </div>
        <div class="signature-block">
          <div class="text-red font-bold" style="margin-bottom: 5px;">PENTACORE</div>
          <div class="signature-name text-red">${customerName}</div>
          <div class="signature-title">Received by</div>
        </div>
      </div>
    </body>
    </html>
  `
}
