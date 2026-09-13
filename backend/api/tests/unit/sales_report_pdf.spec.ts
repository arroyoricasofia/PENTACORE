import { test } from '@japa/runner'
import {
  generateSalesReportHtml,
  type SalesReportTemplateData,
} from '#templates/sales_report_template'

test.group('Sales & Profitability Report PDF Generation', () => {
  test('generateSalesReportHtml renders complete A4 landscape document with all financial and reconciliation sections', ({
    assert,
  }) => {
    const mockData: SalesReportTemplateData = {
      companyName: 'Pentacore Trading & Supply Corp.',
      reportPeriodText: '2026 Q1',
      dateRangeSubtitle: 'Jan 01, 2026 – Mar 31, 2026',
      warehouseName: 'Bulacan Warehouse',
      generatedAtIso: '2026-09-14T00:00:00.000Z',
      actor: {
        fullName: 'Maria Santos',
        roleName: 'Inventory Specialist',
      },
      kpis: {
        totalUnitsSold: 3420,
        avgSellingPrice: 1850.0,
        totalGrossRevenue: 6327000.0,
        totalDiscounts: 215400.0,
        totalNetRevenue: 6111600.0,
        avgBuyingPrice: 1204.82,
        totalCogs: 4120500.0,
        totalGrossProfit: 1991100.0,
        grossMarginPct: 32.58,
        markupPct: 48.32,
      },
      ledgerItems: [
        {
          sku: 'PLY-ACA-18',
          variantName: 'Acacia Marine Plywood 18mm (regular)',
          isDiscounted: false,
          unitsSold: 30,
          sellingPrice: 2000.0,
          discounts: 0.0,
          grossRevenue: 60000.0,
          netRevenue: 60000.0,
          buyingPrice: 1200.0,
          cogs: 36000.0,
          grossProfit: 24000.0,
          grossMargin: 40.0,
          markup: 66.67,
        },
        {
          sku: 'PLY-ACA-18',
          variantName: 'Acacia Marine Plywood 18mm (discounted)',
          isDiscounted: true,
          unitsSold: 15,
          sellingPrice: 2000.0,
          discounts: 3000.0,
          grossRevenue: 30000.0,
          netRevenue: 27000.0,
          buyingPrice: 1200.0,
          cogs: 18000.0,
          grossProfit: 9000.0,
          grossMargin: 33.33,
          markup: 50.0,
        },
      ],
      reconciliation: {
        beginningInventory: 12450000.0,
        purchases: 6280000.0,
        goodsAvailableForSale: 18730000.0,
        cogs: 4120500.0,
        endingInventory: 14609500.0,
        averageInventory: 13529750.0,
        inventoryTurnover: 0.3045,
        daysInventoryOutstanding: 295.5,
        periodDays: 90,
      },
    }

    const html = generateSalesReportHtml(mockData)

    assert.isString(html)
    assert.include(html, 'Pentacore Trading & Supply Corp.')
    assert.include(html, 'Bulacan Warehouse')
    assert.include(html, '2026 Q1')
    assert.include(html, 'Executive KPI Summary Cards')
    assert.include(html, 'Itemized Sales Profitability Ledger')
    assert.include(html, 'PLY-ACA-18')
    assert.include(html, 'Inventory Reconciliation')
    assert.include(html, 'Beginning Inventory')
    assert.include(html, '+ Purchases')
    assert.include(html, 'Goods Available for Sale')
    assert.include(html, '- COGS')
    assert.include(html, '= Ending Inventory')
    assert.include(html, 'Inventory Turnover')
    assert.include(html, 'Days Inventory Outstanding (DIO)')
    assert.include(html, 'Variant &amp; SKU')
    assert.include(html, 'item-cell')
    assert.include(html, 'variant-name')
    assert.include(html, 'variant-sku')
    assert.notInclude(html, 'td-pos')
    assert.notInclude(html, 'td-neg')
    assert.include(html, 'Chief Executive Officer (CEO)')
    assert.include(html, 'Maria Santos')
  })
})
