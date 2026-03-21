export enum CustomerOrderStatus {
    PENDING = 'pending',
    IN_TRANSIT = 'in transit',
    FAILED_TRANSIT= 'failed transit',
    FOR_PICKUP = 'for pickup',
    DELIVERED = 'delivered',
    RETURNED = 'returned',
    FOR_RETURN = 'for return',
    CANCEL_REQUESTED = 'cancel requested',
    CANCELLED = 'cancelled',
    PARTIALLY_COMPLETED = 'partially completed',
}