const asAmount = (value) => {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : 0;
};

export function getCustomerOrderMetrics(orders, customerId) {
    const customerOrders = (Array.isArray(orders) ? orders : [])
        .filter((entry) => String(entry?.order_process?.customer_id) === String(customerId))
        .sort((left, right) => {
            const leftDate = new Date(left?.order_process?.created_at || 0).getTime();
            const rightDate = new Date(right?.order_process?.created_at || 0).getTime();
            return rightDate - leftDate;
        });

    return {
        orders: customerOrders,
        orderCount: customerOrders.length,
        spent: customerOrders.reduce(
            (total, entry) => total + asAmount(entry?.order_process?.total_amount),
            0,
        ),
        lastOrderAt: customerOrders[0]?.order_process?.created_at || null,
    };
}
