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
    last4WeeksAvgDemand: number;
    forecastedDemand: number;
    lastWeekActual?: number;
    lastWeekPredicted?: number;
    variance?: number;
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

export interface ModelPrediction {
    id: number;
    skuId: string;
    productName: string | null;
    storeId: string;
    storeName: string | null;
    weekStart: string;
    predictedDemand: number;
    currentStock: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface PipelineRunStatus {
    latestRun: {
        id: number;
        status: string;
        startedAt: string;
        completedAt: string | null;
        errorMessage: string | null;
        validationRmse: number | null;
        validationMape: number | null;
        createdAt: string;
        updatedAt: string;
    } | null;
}

export interface HistoricalDemandPoint {
    weekStart: string;
    actualDemand: number;
}

export interface ForecastVarianceItem {
    skuId: string;
    productName: string | null;
    storeId: string;
    storeName: string | null;
    actualDemand: number;
    predictedDemand: number;
    variance: number;
    variancePercent: number;
    nextWeekPredictedDemand: number | null;
    forecastedDemand: number;
    currentStock: number | null;
    last4WeeksAvgDemand: number;
}

export interface ForecastVarianceResponse {
    overForecasted: ForecastVarianceItem[];
    underForecasted: ForecastVarianceItem[];
}

export interface SkuLevelMetrics {
    rmse: number | null;
    mape: number | null;
    accuracy: number | null;
}

