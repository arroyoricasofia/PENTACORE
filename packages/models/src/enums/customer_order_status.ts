export enum CustomerOrderStatus {
    PENDING = 'pending',
    IN_TRANSIT = 'in transit',
    FAILED_TRANSIT= 'failed transit',
    FOR_PICKUP = 'for pickup',
    DELIVERED = 'delivered',
    RETURNED = 'returned',
    PARTIALLY_RETURNED = 'partially returned',
    FOR_RETURN = 'for return',
    FOR_DELIVERY = 'for delivery',
    CANCEL_REQUESTED = 'cancel requested',
    CANCELLED = 'cancelled',
    PARTIALLY_COMPLETED = 'partially completed',
    COMPLETED = 'completed',
    PENDING_PAYMENT = 'pending payment',
    AWAITING_STOCK = 'awaiting stock',
    PAYMENT_RESUBMISSION = 'payment resubmission',
    PARTIALLY_READY_FOR_PICKUP = 'partially ready for pickup',
    PARTIALLY_READY_FOR_DELIVERY = 'partially ready for delivery',
}

export interface OrderStatusGroupDefinition {
    key: string;
    label: string;
    statuses: CustomerOrderStatus[];
}

export const ORDER_STATUS_GROUPS: Record<string, OrderStatusGroupDefinition> = {
    payment: {
        key: 'payment',
        label: 'Pending Payment',
        statuses: [
            CustomerOrderStatus.PENDING,
            CustomerOrderStatus.PENDING_PAYMENT,
            CustomerOrderStatus.PAYMENT_RESUBMISSION,
            CustomerOrderStatus.AWAITING_STOCK,
        ],
    },
    fulfillment: {
        key: 'fulfillment',
        label: 'Ready for Fulfillment',
        statuses: [
            CustomerOrderStatus.FOR_PICKUP,
            CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
            CustomerOrderStatus.FOR_DELIVERY,
            CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
        ],
    },
    transit: {
        key: 'transit',
        label: 'In Transit & Shipping',
        statuses: [
            CustomerOrderStatus.IN_TRANSIT,
            CustomerOrderStatus.DELIVERED,
            CustomerOrderStatus.FAILED_TRANSIT,
        ],
    },
    completed: {
        key: 'completed',
        label: 'Completed',
        statuses: [
            CustomerOrderStatus.COMPLETED,
            CustomerOrderStatus.PARTIALLY_COMPLETED,
        ],
    },
    returns: {
        key: 'returns',
        label: 'Returns & Refunds',
        statuses: [
            CustomerOrderStatus.FOR_RETURN,
            CustomerOrderStatus.RETURNED,
            CustomerOrderStatus.PARTIALLY_RETURNED,
        ],
    },
    cancelled: {
        key: 'cancelled',
        label: 'Cancelled',
        statuses: [
            CustomerOrderStatus.CANCEL_REQUESTED,
            CustomerOrderStatus.CANCELLED,
        ],
    },
};
