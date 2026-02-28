import factory from '@adonisjs/lucid/factories'
import PhysicalCountVariance from '#models/physical_count_variance'

export const PhysicalCountVarianceFactory = factory
  .define(PhysicalCountVariance, ({ faker }) => {
    const randQty = () => faker.number.int({ min: 0, max: 100 })
    return {
      openingSnapshotGood: randQty(),
      openingSnapshotSemiDamaged: randQty(),
      openingSnapshotDamaged: randQty(),
      openingCountedGood: randQty(),
      openingCountedSemiDamaged: randQty(),
      openingCountedDamaged: randQty(),
      openingVarianceGood: randQty(),
      openingVarianceSemiDamaged: randQty(),
      openingVarianceDamaged: randQty(),
      closingSnapshotGood: randQty(),
      closingSnapshotSemiDamaged: randQty(),
      closingSnapshotDamaged: randQty(),
      closingCountedGood: randQty(),
      closingCountedSemiDamaged: randQty(),
      closingCountedDamaged: randQty(),
      closingVarianceGood: randQty(),
      closingVarianceSemiDamaged: randQty(),
      closingVarianceDamaged: randQty(),
      hasOpeningVariance: faker.datatype.boolean(),
      hasClosingVariance: faker.datatype.boolean(),
      hasVariance: faker.datatype.boolean(),
      isClosingComplete: faker.datatype.boolean(),
    }
  })
  .build()
