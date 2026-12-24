export const getLowStockItems = (items) =>
  items
    .filter((item) => Number(item.current_quantity || 0) <= Number(item.low_stock_alert || 0))
    .sort((a, b) => Number(a.current_quantity || 0) - Number(b.current_quantity || 0));
