export interface ProductPerformanceItem {
    variationId?: number;
    skuId: string;
    variantName: string | null;
    productName: string | null;
    movementType?: string | null;
    abcxyz?: string;
    totalNext4WkDemand: number;
    storeId: string;
    storeName: string | null;
    inventoryPosition: number;
    onHandStock: number;
    onOrderStock: number;
    riskStatus: 'Critical' | 'High Risk' | 'Moderate Risk' | 'Stable' | 'Overstock';
    riskBaseStatus?: 'Critical' | 'High Risk' | 'Moderate Risk' | 'Stable' | 'Overstock';
    riskDirection?: 'under' | 'over' | 'neutral';
    turnoverAdjustment?: number;
    abcxyzDelta?: number;
    rawRisk?: number;
    finalRisk?: number;
    baseRisk?: number;
    skuDaysOfSupply?: number | null;
    isCostComplete?: boolean;
    categoryName?: string | null;
    supplierName?: string | null;
    lastComputedAt?: string | null;
    unitSellingPrice?: number;
    projectedRevenue?: number;
    pessimisticRevenue?: number;
    optimisticRevenue?: number;
    demandP10?: number;
    demandP90?: number;
    criticalLevel?: number;
    lowStockLevel?: number;
    bufferStock?: number;
    reservedStock?: number;
}

// ---------------------------------------------------------------------------
// Sales & Inventory Operations Dashboard DTOs (/sales)
// ---------------------------------------------------------------------------

export interface ProjectedRevenueSummary {
    projectedRevenue: number;          // P50 expected revenue
    pessimisticRevenue: number;        // P10 lower bound revenue
    optimisticRevenue: number;         // P90 upper bound revenue
    baselineRevenue: number;           // Preceding 4-week actual fulfilled revenue
    growthRatePct: number | null;      // ((P50 - baseline) / baseline) * 100
    revenueVariance: number;           // Absolute currency difference (P50 - baseline)
}

export interface CategoryVariantStat {
    sku: string;
    variantName: string;
    productName: string;
    revenue: number;
    units: number;
    contributionPctOfCategory: number; // Share of its category's revenue (0 - 100)
}

export interface CategoryRevenueItem {
    categoryId: number | null;
    categoryName: string;
    projectedRevenue: number;          // P50 forward revenue (₱)
    projectedUnits: number;            // P50 forward volume
    projectedContributionPct: number;  // Share of total projected revenue (0 - 100)
    topProjectedVariant?: CategoryVariantStat | null;
    leastProjectedVariant?: CategoryVariantStat | null;
    projectedVariants?: CategoryVariantStat[]; // All variants ordered by revenue descending
    actualRevenue: number;             // Preceding 28 days realized revenue (₱)
    actualUnits: number;               // Preceding 28 days realized units
    actualContributionPct: number;     // Share of total realized revenue (0 - 100)
    topActualVariant?: CategoryVariantStat | null;
    leastActualVariant?: CategoryVariantStat | null;
    actualVariants?: CategoryVariantStat[];    // All variants ordered by revenue descending
    growthRatePct: number | null;      // Growth rate % vs past 4W
}

export interface OperationalKpiSummary {
    totalInventoryValueAtCost: number;
    isCostComplete: boolean;
    missingCostVariationCount: number;
    missingCostUnits: number;
    inventoryValueTrendPct?: number | null;
    quarterlyInventoryTurnover?: {
        periodLabel: string;
        periodStart: string;
        periodEnd: string;
        turnover: number | null;
        cogs: number;
        avgInventory: number;
        isComplete: boolean;
        missingCostVariationCount: number;
        missingCostUnits: number;
        turnoverVariance?: number | null;
        previousQuarterLabel?: string | null;
    };
    projectedRevenueSummary?: ProjectedRevenueSummary;
    categoryRevenueContribution?: CategoryRevenueItem[];
}



export interface HistoricalDemandPoint {
    weekStart: string;
    actualDemand: number;
    p10?: number | null;
    p50?: number | null;
    p90?: number | null;
}

export interface ForecastDemandPoint {
    weekStart: string;
    p10: number;
    p50: number;
    p90: number;
    uncertaintyRange: number;
}

export interface ProductChartData {
    skuId: string;
    storeId: string;
    historicalDemand: HistoricalDemandPoint[];
    forecastDemand: ForecastDemandPoint[];
}

export interface GlobalReliabilityMetrics {
    isActive: boolean;
    latestRun: {
        id: number;
        startedAt: string;
        completedAt: string | null;
        status: string;
        errorMessage: string | null;
        validationWmape: number | null;
        globalAccuracyPct: number | null;
        validationCoverageRate: number | null;
        validationPinballLoss: number | null;
        trainingType: 'refitted_tree_structure' | 'reran_optuna' | 'full_train_scratch' | null;
        isPromoted: boolean | null;
        modelRole: 'champion' | 'challenger' | 'archived' | 'rejected' | null;
        modelVersion: string | null;
    } | null;
}

export interface ModelPrediction {
    id: number;
    pipelineRunId: number | null;
    skuId: string;
    productName: string | null;
    storeId: string;
    storeName: string | null;
    weekStart: string;
    predictedDemandP10: number | null;
    predictedDemandP50: number | null;
    predictedDemandP90: number | null;
    uncertaintyRange: number | null;
    createdAt: string;
    updatedAt: string;
}

export type ProductPerformance = ProductPerformanceItem;
export type PipelineRunStatus = GlobalReliabilityMetrics;

// ---------------------------------------------------------------------------
// Model Reliability & Performance Dashboard DTOs (/model)
// ---------------------------------------------------------------------------

export interface ActiveChampionMetrics {
    modelVersion: string | null;
    lastUpdated: string | null;
    wmape: number | null;
    coverageRate: number | null;
    pinballLoss: number | null;
}

export interface StepCoverageItem {
    step: number; // 1, 2, 3, or 4
    stepLabel: string; // e.g. "Step 1 (Week t+1)"
    coverageRatePct: number;
    targetMinPct: number; // 80.0
    targetMaxPct: number; // 90.0
}

export interface ChampionWmapeTrendItem {
    runId: number;
    modelVersion: string;
    promotedAt: string;
    wmape: number;
    modelRole: 'champion' | 'archived';
}

export interface PipelineRunLogItem {
    id: number;
    startedAt: string;
    completedAt: string | null;
    status: 'success' | 'failed' | 'running';
    errorMessage: string | null;
    validationWmape: number | null;
    validationCoverageRate: number | null;
    validationPinballLoss: number | null;
    trainingType: string | null;
    isPromoted: boolean | null;
    modelRole: 'champion' | 'challenger' | 'archived' | 'rejected' | null;
    modelVersion: string | null;
}

export interface PipelineRunLogQuery {
    status?: string;
    trainingType?: string;
    startDate?: string;
    endDate?: string;
}

export interface ModelReliabilityAnalyticsResponse {
    championMetrics: ActiveChampionMetrics;
    stepCoverage: StepCoverageItem[];
    championWmapeTrend: ChampionWmapeTrendItem[];
    pipelineRuns: PipelineRunLogItem[];
    lastCalculationTimestamp?: string | null;
}
