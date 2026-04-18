# Implementation Plan: Universal Stock Visibility & Uncoupled Purchase Orders

This plan outlines the changes required to implement a "Universal" inventory view and decouple the Purchase Order creation flow from warehouse-specific stock records.

## User Review Required

> [!IMPORTANT]
> **Stock Thresholds in Universal View**: In the "All Warehouses" view, thresholds (Critical/Low Stock) will be calculated as the **sum of thresholds** across all warehouses. This ensures that the global alerts reflect the combined needs of all storage locations.
> 
> **PO Destination**: Purchase orders still require a destination warehouse for shipping purposes. However, the **item selection** will now allow searching all products/variations globally, not just those already registered in that warehouse.

## Proposed Changes

### Backend Refactoring

#### [MODIFY] [inventories_service.ts](file:///c:/MJ/Clients/Pentacore/backend/api/app/services/inventories_service.ts)
- Update `inventoryIndex` to support `warehouseId === 'all'`.
- Implement SQL aggregation (`SUM`, `GROUP BY variation_id`) for quantities and thresholds.
- Update `summaryQuery` to aggregate across the entire fleet when in "All" mode.

#### [MODIFY] [inventory_orders_service.ts](file:///c:/MJ/Clients/Pentacore/backend/api/app/services/inventory_orders_service.ts)
- Ensure PO creation doesn't require pre-existing `WarehouseStock` records for selected items. (Confirmed: `StocksService` already handles auto-creation on receive).

---

### Frontend Refactoring

#### [MODIFY] [inventory-api.ts](file:///c:/MJ/Clients/Pentacore/frontend/apps/portal/src/app/features/inventory/services/inventory-api.ts)
- Allow `warehouseId` to be passed as `'all'` or `null` for the index endpoint.

#### [MODIFY] [inventory.store.ts](file:///c:/MJ/Clients/Pentacore/frontend/apps/portal/src/app/features/inventory/store/inventory.store.ts)
- Relax the filter condition in the `load` method to allow loading when `warehouseId === 'all'`.
- Add a computed `isGlobalView` property to help UI state management.

#### [MODIFY] [inventory-page.ts](file:///c:/MJ/Clients/Pentacore/frontend/apps/portal/src/app/features/inventory/components/inventory-page/inventory-page.ts)
- Update UI logic to disable warehouse-specific actions (Adjustment, Toggle Availability) when in global view.
- Update the warehouse dropdown/selector to include an "All Warehouses" option.

#### [MODIFY] [Purchase Order Modals/Services]
- Update item selection components to use the global `variations` index instead of filtering by the currently selected warehouse's stock.

## Open Questions

> [!WARNING]
> Should we introduce a "Primary Warehouse" concept for the "All Warehouses" view to handle default actions, or should we strictly make it a read-only summary view?

## Verification Plan

### Automated Tests
- `npm run test` on backend to ensure aggregated counts match the sum of individual warehouse records.
- Verify `InventoryIndexRequest` with `warehouseId=all` returns the expected grouped data.

### Manual Verification
1. Open the Inventory page and select "All Warehouses". Verify the totals match the sum of individual locations.
2. Create a Purchase Order for a product that has NEVER been in the targeted warehouse. Ensure the order is created successfully and the stock record is initialized upon receiving.
