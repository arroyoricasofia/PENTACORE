export interface PhysicalCountVariance {
    id: number
    reportId: string
    variationId: number
    // Opening snapshot
    openingSnapshotGood: number
    openingSnapshotSemiDamaged: number
    openingSnapshotDamaged: number
    // Opening counted
    openingCountedGood: number
    openingCountedSemiDamaged: number
    openingCountedDamaged: number
    // Opening variance
    openingVarianceGood: number
    openingVarianceSemiDamaged: number
    openingVarianceDamaged: number
    // Closing snapshot
    closingSnapshotGood: number
    closingSnapshotSemiDamaged: number
    closingSnapshotDamaged: number
    // Closing counted
    closingCountedGood: number
    closingCountedSemiDamaged: number
    closingCountedDamaged: number
    // Closing variance
    closingVarianceGood: number
    closingVarianceSemiDamaged: number
    closingVarianceDamaged: number
    // Flags
    hasOpeningVariance: boolean
    hasClosingVariance: boolean
    hasVariance: boolean
    isClosingComplete: boolean
    createdAt: string | null
    updatedAt: string | null
}