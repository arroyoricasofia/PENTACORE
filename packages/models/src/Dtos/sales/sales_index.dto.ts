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
    skuTurnover90d?: number | null;
    isCostComplete?: boolean;
    categoryName?: string | null;
    supplierName?: string | null;
    reservedStock?: number;
    lastComputedAt?: string | null;
    skuMae: number | null;
    skuRmse: number | null;

    // Active stock thresholds stored in warehouse_stocks
    activeCriticalLevel: number;
    activeLowStockLevel: number;
    activeBufferStock: number;

    // AI-recommended thresholds: 4-week cumulative P10 / P50 / P90 sums
    recommendedCriticalStock: number;
    recommendedLowStock: number;
    recommendedBufferStock: number;

    // Operational metrics for Sales Dashboard
    daysOfSupply: number | null;
    safetyStockDays: number | null;
    safetyStockStatus: 'optimal' | 'critical' | 'lean' | 'excess' | null;
    leadTimeDays: number;
    forecastSumP10: number;
    forecastSumP50: number;
    forecastSumP90: number;
}

// ---------------------------------------------------------------------------
// Sales & Inventory Operations Dashboard DTOs (/sales)
// ---------------------------------------------------------------------------

export interface OperationalKpiSummary {
    totalInventoryValueAtCost: number;
    isCostComplete: boolean;
    missingCostVariationCount: number;
    missingCostUnits: number;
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
    };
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

export interface SkuLevelMetrics {
    skuMae: number | null;
    skuRmse: number | null;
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
}
