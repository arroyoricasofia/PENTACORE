import { DateTime } from 'luxon'
import type PurchaseRequisition from '#models/purchase_requisition'

export function generatePurchaseRequisitionHtml(requisition: PurchaseRequisition): string {
  const dateCreated = requisition.createdAt
    ? requisition.createdAt.toFormat('d-MMM-yy').toUpperCase()
    : ''
  const dateToday = DateTime.now().toFormat('d-MMM-yy').toUpperCase()

  const itemsHtml = requisition.items
    .map(
      (item) => `
    <tr>
      <td class="td-qty">${item.amount}</td>
      <td class="td-unit"></td>
      <td class="td-sku">${item.variation?.sku || 'N/A'}</td>
      <td>${item.variation?.product?.name || 'Unknown Product'} — ${item.variation?.name || 'Unknown Variant'}</td>
    </tr>
  `
    )
    .join('')

  const emptyRowsCount = Math.max(0, 10 - requisition.items.length)
  const emptyRowsHtml = Array.from({ length: emptyRowsCount })
    .map(
      () => `
    <tr>
      <td class="td-qty">&nbsp;</td>
      <td class="td-unit">&nbsp;</td>
      <td class="td-sku">&nbsp;</td>
      <td>&nbsp;</td>
    </tr>
  `
    )
    .join('')

  const totalUnits = requisition.items.reduce((sum, item) => sum + (item.amount ?? 0), 0)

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
          color: #333;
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
        .status-tag {
          color: #e67e22;
          font-weight: bold;
          margin-right: 20px;
          display: inline-block;
          width: 80px;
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
          background-color: #f5f5f5;
        }
        .td-qty {
          width: 80px;
          text-align: center;
          font-weight: bold;
        }
        .td-unit {
          width: 80px;
          text-align: center;
          font-weight: bold;
        }
        .td-sku {
          width: 160px;
          font-size: 11px;
          color: #555;
        }
        .totals-row td {
          font-weight: bold;
          border-top: 2px solid black;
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
        .note-section {
          margin-bottom: 15px;
          padding: 8px 12px;
          border: 1px solid #ccc;
          border-radius: 4px;
          background-color: #fafafa;
          font-size: 12px;
          line-height: 1.5;
        }
        .note-label {
          font-weight: bold;
          margin-bottom: 4px;
          color: #333;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>PentaCore</h1>
        <h2>PURCHASE ORDER</h2>
      </div>

      <div class="info-section">
        <div class="info-left">
           <div class="font-bold">${dateCreated}</div>
           <div><strong style="font-size: 14px;">PENTACORE</strong></div>
        </div>
        <div class="info-right">
           <div class="text-red">${dateToday}</div>
           <div class="text-red">PO# ${requisition.name || 'N/A'}</div>
           <div class="text-red" style="font-size: 11px;">Pentacore System</div>
        </div>
      </div>

      ${
        requisition.note
          ? `
      <div class="note-section">
        <div class="note-label">Note:</div>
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
            <th class="td-sku">SKU</th>
            <th>DESCRIPTION</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          ${emptyRowsHtml}
          <tr class="totals-row">
            <td class="td-qty">${totalUnits}</td>
            <td class="td-unit"></td>
            <td class="td-sku"></td>
            <td>TOTAL</td>
          </tr>
        </tbody>
      </table>

    </body>
    </html>
  `
}
