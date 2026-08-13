import { z } from 'zod';
import { ReceivingType, DiscrepancyReportReason } from "@pentacore/models";
import { DiscrepancyReportItemRequestSchema } from "../discrepancy_report/discrepancy_report_item.validator.js";

const nullableNumberOrZero = () =>
    z.coerce.number().transform(val => val === 0 ? null : val).nullable()

const BaseConfirmInventoryItemSchema = z.object({
    receivedGood: nullableNumberOrZero(),
    receivedDamaged: nullableNumberOrZero(),
    receivedSemiDamaged: nullableNumberOrZero(),
});

export const ConfirmInventoryOrderItemSchema = z.discriminatedUnion('receivingType', [
    BaseConfirmInventoryItemSchema.extend({
        receivingType: z.literal(ReceivingType.EXPECTED),
        itemId: z.coerce.number().positive(),
    }),
    BaseConfirmInventoryItemSchema.extend({
        receivingType: z.literal(ReceivingType.UNEXPECTED),
        variationId: z.coerce.number().positive(),
    }),
]);

export type ConfirmInventoryOrderItem = z.infer<typeof ConfirmInventoryOrderItemSchema>;

export interface NormalizedConfirmItem {
    variationId: number;
    receivedGood: number | null;
    receivedDamaged: number| null;
    receivedSemiDamaged: number| null;
}

export const ConfirmDiscrepancyReportSchema = z.object({
    pallet: z.coerce.number().int().nonnegative().nullable().optional(),
    reason: z.nativeEnum(DiscrepancyReportReason),
    description: z.string().max(2000).nullable().optional(),
    warehouseSupervisorId: z.uuid().optional(),
    items: z.array(DiscrepancyReportItemRequestSchema).min(1),
    attachmentIds: z.array(z.uuid()).optional(),
});

export type ConfirmDiscrepancyReport = z.infer<typeof ConfirmDiscrepancyReportSchema>;