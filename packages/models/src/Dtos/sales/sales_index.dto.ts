export interface SalesSummary {
    fromDate: string;
    toDate: string;
    totalSales: number;
    totalShipping: number;
    orderCount: number;
    averageOrderValue: number;
    conversionRate: number;
}

export interface SalesTimeSeries {
    date: string;
    revenue: number;
}

export interface ProductPerformance {
    rank: number;
    sku: string;
    productName: string;
    cmRatio: string;
    gmroi: number;
    revenue: number;
    quantitySold: number;
}

export interface StockoutRisk {
    name: string;
    sku: string;
    daysLeft: number;
}

export interface SalesIndex {
    summary: SalesSummary;
    timeSeries: SalesTimeSeries[];
    productPerformance: ProductPerformance[];
    stockoutRisk: StockoutRisk[];
}
