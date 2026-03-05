import { z } from 'zod';
import {ReceivingType} from "@pentacore/models";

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