import { test } from '@japa/runner'
import { SalesService } from '#services/sales_service'

test.group('QuarterlySalesCsv Report', () => {
  test('generates 13-column CSV with Philippine peso sign and split regular/discounted rows', async ({
    assert,
  }) => {
    const salesService = new SalesService()

    const mockRows = [
      {
        skuId: 'SKU-REG-001',
        variantName: 'Ergonomic Office Chair - Slate Gray',
        is_discounted: false,
        units_sold: 10,
        selling_price: 2500,
        net_revenue: 25000,
        buying_price: 1500,
        cogs: 15000,
      },
      {
        skuId: 'SKU-DISC-002',
        variantName: 'Executive Leather Desk - Walnut',
        is_discounted: true,
        units_sold: 5,
        selling_price: 12000,
        net_revenue: 50000,
        buying_price: 7000,
        cogs: 35000,
      },
    ]

    const { buffer, filename } = await salesService.generateQuarterlySalesCsv(
      'mock-warehouse-id',
      'Bulacan Warehouse',
      1,
      2026,
      undefined,
      undefined,
      mockRows
    )

    assert.isTrue(filename.endsWith('.csv'))
    const content = buffer.toString('utf-8')

    // Verify UTF-8 BOM
    assert.isTrue(content.startsWith('\uFEFF'))

    const lines = content.replace('\uFEFF', '').split('\r\n').filter(Boolean)
    assert.isTrue(lines.length >= 2, 'Expected at least header and summary lines')

    const header = lines[0]
    const expectedHeader = [
      'Warehouse',
      'SKU',
      'Variant Name',
      'Units Sold',
      'Selling Price',
      'Discounts',
      'Gross Revenue',
      'Net Revenue',
      'Buying Price',
      'COGS',
      'Gross Profit',
      'Gross Margin %',
      'Markup %',
    ].join(',')

    assert.equal(header, expectedHeader)

    // Summary line should be the last line
    const summaryLine = lines[lines.length - 1]
    assert.include(summaryLine, '"TOTAL / SUMMARY"')

    // Verify data lines
    const dataLines = lines.slice(1, -1)
    assert.equal(dataLines.length, 2)
    const firstDataLine = dataLines[0]
    assert.include(firstDataLine, '₱')
    assert.match(firstDataLine, /\((regular|discounted)\)/)

    const parsePeso = (val: string) => Number(val.replace(/[^0-9.-]+/g, ''))

    // Verify accounting invariant across all data rows
    for (const line of dataLines) {
      // Simple CSV parser for quoted fields
      const cols =
        line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g)?.map((c) => c.replace(/^"|"$/g, '')) ?? []
      if (cols.length >= 8) {
        const variantName = cols[2]
        const discounts = cols[5]
        const grossRevenue = cols[6]
        const netRevenue = cols[7]

        if (variantName.includes('(regular)')) {
          assert.equal(discounts, '₱ 0.00', `Regular row ${variantName} should have 0 discount`)
          assert.equal(
            grossRevenue,
            netRevenue,
            `Regular row ${variantName} Gross Revenue (${grossRevenue}) must equal Net Revenue (${netRevenue})`
          )
        } else if (variantName.includes('(discounted)')) {
          // Discounts must be non-negative and Gross >= Net numerically
          const numGross = parsePeso(grossRevenue)
          const numNet = parsePeso(netRevenue)
          assert.isTrue(
            numGross >= numNet,
            `Discounted row ${variantName} Gross Revenue (${numGross}) must be >= Net Revenue (${numNet})`
          )
        }
      }
    }
  })

  test('generates dynamic filename for custom date range export', async ({ assert }) => {
    const salesService = new SalesService()

    const { filename } = await salesService.generateQuarterlySalesCsv(
      'mock-warehouse-id',
      'Bulacan Warehouse',
      undefined,
      undefined,
      '2026-05-01',
      '2026-06-15',
      []
    )

    assert.include(filename, '2026-05-01_to_2026-06-15')
    assert.isTrue(filename.endsWith('.csv'))
  })
})
