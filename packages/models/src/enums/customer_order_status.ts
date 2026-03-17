export enum CustomerOrderStatus {
    PENDING = 'pending',
    IN_TRANSIT = 'in transit',
    FAILED_TRANSIT= 'failed transit',
    FOR_PICKUP = 'for pickup',
    DELIVERED = 'delivered',
    RETURNED = 'returned',
    FOR_RETURN = 'for return',
    CANCELLED = 'cancelled',
    PARTIALLY_COMPLETED = 'partially completed',
}