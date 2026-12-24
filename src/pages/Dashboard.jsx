import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Package,
  Plus,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useProducts } from '../context/ProductContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { API } from '../services/appService';

const EMPTY_ARRAY = [];

const localDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatMoney = (value) =>
  `Rs ${Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

const paymentLabel = (method) => {
  const labels = {
    cash: 'Cash',
    card: 'Card',
    loan: 'Credit',
    partial_cash: 'Partial cash',
  };
  return labels[method] || method || 'Other';
};

const readShowStockAlerts = (user) => {
  const accountId = user?.casior_id || user?.candidate_id || 'guest';
  try {
    const preferences = JSON.parse(localStorage.getItem(`pos_settings:${accountId}`) || '{}');
    return preferences.showStockAlerts !== false;
  } catch {
    return true;
  }
};

const StatCard = ({ title, value, detail, icon: Icon, tone }) => (
  <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <p className="mt-2 break-words text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{value}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>
      </div>
      <span className={`rounded-xl p-3 ${tone}`}>
        {React.createElement(Icon, { className: 'h-5 w-5', 'aria-hidden': true })}
      </span>
    </div>
  </article>
);

const Section = ({ title, subtitle, action, children, className = '' }) => (
  <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
      <div>
        <h2 className="font-semibold text-slate-900 dark:text-white">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

const Dashboard = ({ onNavigate }) => {
  const { candidateAllData, loading, error } = useProducts();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [selectedDate, setSelectedDate] = useState(() => localDateValue(new Date()));
  const [showStockAlerts] = useState(() => readShowStockAlerts(user));

  const items = candidateAllData?.items || EMPTY_ARRAY;
  const profitItems = candidateAllData?.item_costs || items;
  const customers = candidateAllData?.customers || EMPTY_ARRAY;
  const orders = candidateAllData?.orders || EMPTY_ARRAY;
  const today = localDateValue(new Date());
  const [profitPeriod, setProfitPeriod] = useState('day');
  const [selectedProfitMonth, setSelectedProfitMonth] = useState(() => localDateValue(new Date()).slice(0, 7));

  const dailyData = useMemo(() => {
    const customersById = new Map(customers.map((customer) => [String(customer.customer_id), customer]));
    const productsById = new Map(items.map((item) => [String(item.item_id), item]));
    const dayOrders = orders.filter(({ order_process: order }) => {
      if (!order?.created_at) return false;
      const date = new Date(order.created_at);
      return !Number.isNaN(date.getTime()) && localDateValue(date) === selectedDate;
    });

    const hourlySales = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      sales: 0,
      orders: 0,
    }));
    const productSales = new Map();
    const paymentTotals = new Map();
    let grossSales = 0;
    let collected = 0;
    let unitsSold = 0;
    const customerIds = new Set();

    dayOrders.forEach(({ order_process: order, items: orderItems = [] }) => {
      const total = Number(order.total_amount || 0);
      const paid = Number(order.paid_amount ?? (order.payment_method === 'loan' ? 0 : total));
      grossSales += total;
      collected += paid;

      if (order.customer_id != null) customerIds.add(String(order.customer_id));

      const hour = new Date(order.created_at).getHours();
      hourlySales[hour].sales += total;
      hourlySales[hour].orders += 1;

      const method = paymentLabel(order.payment_method);
      paymentTotals.set(method, (paymentTotals.get(method) || 0) + paid);

      orderItems.forEach((line) => {
        const quantity = Number(line.quantity || 0);
        const itemId = String(line.item_id);
        const product = productsById.get(itemId);
        const existing = productSales.get(itemId) || {
          id: itemId,
          name: line.item_name || product?.item_name || t('Unknown product'),
          quantity: 0,
          revenue: 0,
          image: product?.image_code,
        };
        existing.quantity += quantity;
        existing.revenue += Math.max(Number(line.price || 0) - Number(line.discount || 0), 0) * quantity;
        productSales.set(itemId, existing);
        unitsSold += quantity;
      });
    });

    return {
      orders: dayOrders,
      grossSales,
      collected,
      outstanding: Math.max(grossSales - collected, 0),
      unitsSold,
      customerCount: customerIds.size,
      hourlySales,
      productSales: [...productSales.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
      paymentTotals: [...paymentTotals.entries()].sort((a, b) => b[1] - a[1]),
      customersById,
    };
  }, [customers, items, orders, selectedDate, t]);

  const profitData = useMemo(() => {
    const productsById = new Map(profitItems.map((item) => [String(item.item_id), item]));
    let sales = 0;
    let baseCost = 0;
    let discounts = 0;
    let orderCount = 0;
    let missingCostLines = 0;

    orders.forEach((entry) => {
      const order = entry?.order_process;
      if (!order?.created_at || (order.status_id != null && Number(order.status_id) !== 1)) return;

      const createdAt = new Date(order.created_at);
      if (Number.isNaN(createdAt.getTime())) return;
      const orderDate = localDateValue(createdAt);
      const inPeriod = profitPeriod === 'day'
        ? orderDate === today
        : profitPeriod === 'month'
          ? orderDate.slice(0, 7) === selectedProfitMonth
          : orderDate.slice(0, 4) === today.slice(0, 4);
      if (!inPeriod) return;

      const orderItems = Array.isArray(entry.items) ? entry.items : [];
      const lineSales = orderItems.reduce((total, line) => {
        const quantity = Math.max(Number(line.quantity) || 0, 0);
        const unitPrice = Math.max(Number(line.price) || 0, 0);
        const unitDiscount = Math.max(Number(line.discount) || 0, 0);
        return total + Math.max(unitPrice - unitDiscount, 0) * quantity;
      }, 0);
      const lineDiscounts = orderItems.reduce(
        (total, line) => total + Math.max(Number(line.discount) || 0, 0) * Math.max(Number(line.quantity) || 0, 0),
        0,
      );
      const orderSales = order.total_amount != null && Number.isFinite(Number(order.total_amount))
        ? Number(order.total_amount)
        : Math.max(lineSales - Number(order.discount_amount || 0), 0);
      const recordedDiscounts = Math.max(Number(order.item_discount_amount) || 0, lineDiscounts)
        + Math.max(Number(order.discount_amount) || 0, 0);
      const subtotalDiscounts = Math.max(
        (Number(order.subtotal_amount) || 0) - orderSales,
        0,
      );

      sales += orderSales;
      discounts += Math.max(recordedDiscounts, subtotalDiscounts);
      orderCount += 1;

      orderItems.forEach((line) => {
        const quantity = Math.max(Number(line.quantity) || 0, 0);
        if (quantity === 0) return;

        const product = productsById.get(String(line.item_id));
        if (!product || product.stoke_price == null || !Number.isFinite(Number(product.stoke_price))) {
          missingCostLines += 1;
          return;
        }
        baseCost += Number(product.stoke_price) * quantity;
      });
    });

    return {
      sales,
      baseCost,
      discounts,
      orderCount,
      missingCostLines,
      profit: missingCostLines ? null : sales - baseCost,
    };
  }, [orders, profitItems, profitPeriod, selectedProfitMonth, today]);

  const stockAlerts = useMemo(
    () => items
      .filter((item) => Number(item.current_quantity || 0) <= Number(item.low_stock_alert || 0))
      .sort((a, b) => Number(a.current_quantity || 0) - Number(b.current_quantity || 0))
      .slice(0, 5),
    [items],
  );
  const outOfStockCount = items.filter((item) => Number(item.current_quantity || 0) <= 0).length;
  const maxHourlySales = Math.max(...dailyData.hourlySales.map((entry) => entry.sales), 0);
  const selectedDateLabel = new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const changeDate = (offset) => {
    const date = new Date(`${selectedDate}T12:00:00`);
    date.setDate(date.getDate() + offset);
    setSelectedDate(localDateValue(date));
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-500">{t('Loading dashboard data...')}</p>
        </div>
      </div>
    );
  }

  if (error || !candidateAllData) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
        <h1 className="font-semibold">{t('Dashboard data is unavailable')}</h1>
        <p className="mt-1 text-sm">{error || t('Please sign in again to load your business data.')}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
        >
          {t('Retry')}
        </button>
      </div>
    );
  }

  const maxPaymentTotal = Math.max(...dailyData.paymentTotals.map(([, total]) => total), 0);
  const quickActions = [
    { id: 'pos', label: t('New sale'), icon: Store },
    { id: 'products', label: t('Add product'), icon: Plus },
    { id: 'stock', label: t('Manage stock'), icon: Package },
    { id: 'customers', label: t('Customers'), icon: Users },
    ...(user?.role !== 'admin' ? [{ id: 'orders', label: t('All orders'), icon: ShoppingBag }] : []),
  ];

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-primary-600">{t('Business overview')}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            {t('Dashboard')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t('Daily performance and operations at a glance.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => changeDate(-1)}
            aria-label={t('Previous day')}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
            <CalendarDays className="h-4 w-4 text-slate-500" />
            <span className="sr-only">{t('Choose date')}</span>
            <input
              type="date"
              value={selectedDate}
              max={today}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="min-w-0 bg-transparent text-sm text-slate-700 outline-none dark:text-slate-200"
            />
          </label>
          <button
            type="button"
            onClick={() => changeDate(1)}
            disabled={selectedDate >= today}
            aria-label={t('Next day')}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            >
              {t('Today')}
            </button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{selectedDateLabel}</p>
        <div className="flex flex-wrap gap-2">
          {quickActions.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate?.(id)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-primary-300 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-primary-700"
            >
              {React.createElement(Icon, { className: 'h-4 w-4' })}
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t('Sales')}
          value={formatMoney(dailyData.grossSales)}
          detail={t('Total value of orders for this day')}
          icon={Banknote}
          tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
        />
        <StatCard
          title={t('Collected')}
          value={formatMoney(dailyData.collected)}
          detail={t('Payments received for this day')}
          icon={CreditCard}
          tone="bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
        />
        <StatCard
          title={t('Outstanding')}
          value={formatMoney(dailyData.outstanding)}
          detail={t('Unpaid balance on these orders')}
          icon={Wallet}
          tone="bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
        />
        <StatCard
          title={t('Orders')}
          value={dailyData.orders.length.toLocaleString()}
          detail={`${dailyData.unitsSold.toLocaleString()} ${t('items sold')} · ${dailyData.customerCount.toLocaleString()} ${t('customers')}`}
          icon={ShoppingBag}
          tone="bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
        />
      </div>

      <Section
        title={`${t('Shop profit')}${profitPeriod === 'month' ? ` · ${new Date(`${selectedProfitMonth}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}` : ''}`}
        subtitle={t('Profit is net sales after discounts minus product base costs. Outstanding balances are treated as paid. Current product base prices are used.')}
        action={(
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900" role="group" aria-label={t('Profit period')}>
              {[
                { id: 'day', label: t('Today') },
                { id: 'month', label: t('Month') },
                { id: 'year', label: t('This year') },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={profitPeriod === id}
                  onClick={() => setProfitPeriod(id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    profitPeriod === id
                      ? 'bg-primary-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {profitPeriod === 'month' && (
              <label className="flex items-center rounded-lg border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-900">
                <span className="sr-only">{t('Choose month')}</span>
                <input
                  type="month"
                  value={selectedProfitMonth}
                  max={today.slice(0, 7)}
                  onChange={(event) => setSelectedProfitMonth(event.target.value)}
                  aria-label={t('Choose month')}
                  className="min-w-0 bg-transparent px-1 py-1.5 text-xs text-slate-700 outline-none dark:text-slate-200"
                />
              </label>
            )}
          </div>
        )}
      >
        <div className="grid gap-5 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">{t('Net profit')}</p>
            <p className="mt-2 text-2xl font-bold text-emerald-900 dark:text-emerald-100">
              {profitData.profit == null ? t('Unavailable') : formatMoney(profitData.profit)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('Sales')}</p>
            <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{formatMoney(profitData.sales)}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {profitData.orderCount.toLocaleString()} {t('transactions')}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{t('Base cost')}</p>
            <p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{formatMoney(profitData.baseCost)}</p>
            {profitData.missingCostLines > 0 && (
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                {profitData.missingCostLines} {t('sold order lines are missing a base cost')}
              </p>
            )}
          </div>
          <div className="rounded-xl bg-violet-50 p-4 dark:bg-violet-950/30">
            <p className="text-sm font-medium text-violet-800 dark:text-violet-300">{t('Discounts')}</p>
            <p className="mt-2 text-lg font-bold text-violet-900 dark:text-violet-100">{formatMoney(profitData.discounts)}</p>
            <p className="mt-1 text-xs text-violet-700 dark:text-violet-300">{t('Product and order discounts')}</p>
          </div>
        </div>
      </Section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Section
          title={t('Sales by hour')}
          subtitle={t('Order totals grouped by the time they were placed')}
          className="xl:col-span-2"
        >
          <div className="px-5 pb-5 pt-6">
            {dailyData.orders.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">{t('No sales recorded for this day.')}</p>
            ) : (
              <>
                <div className="flex h-48 items-end gap-1 border-b border-slate-200 dark:border-slate-700 sm:gap-2">
                  {dailyData.hourlySales.map(({ hour, sales, orders: orderCount }) => (
                    <div key={hour} className="group flex h-full min-w-0 flex-1 flex-col justify-end">
                      <div className="relative flex h-full items-end">
                        {sales > 0 && (
                          <div
                            title={`${String(hour).padStart(2, '0')}:00 · ${formatMoney(sales)} · ${orderCount} ${t('orders')}`}
                            className="w-full rounded-t-md bg-primary-500 transition-colors group-hover:bg-primary-600"
                            style={{ height: `${Math.max((sales / maxHourlySales) * 100, 4)}%` }}
                          />
                        )}
                      </div>
                      {[0, 6, 12, 18].includes(hour) && (
                        <span className="mt-2 text-center text-[10px] text-slate-400">{String(hour).padStart(2, '0')}</span>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-500">{t('Hover over a bar to see its sales and order count.')}</p>
              </>
            )}
          </div>
        </Section>

        <Section
          title={t('Payment breakdown')}
          subtitle={t('Collected amount by payment method')}
        >
          <div className="space-y-5 p-5">
            {dailyData.paymentTotals.length ? dailyData.paymentTotals.map(([method, total]) => (
              <div key={method}>
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{t(method)}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(total)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-primary-500"
                    style={{ width: `${maxPaymentTotal ? (total / maxPaymentTotal) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )) : (
              <p className="py-10 text-center text-sm text-slate-500">{t('No payment data for this day.')}</p>
            )}
          </div>
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Section
          title={t('Top products for selected day')}
          subtitle={t('Ranked by units sold')}
          className="xl:col-span-2"
        >
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {dailyData.productSales.length ? dailyData.productSales.map((product, index) => (
              <div key={product.id} className="flex items-center gap-3 px-5 py-3">
                <span className="w-6 text-sm font-semibold text-slate-400">{index + 1}</span>
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                  {product.image ? (
                    <img
                      src={API.getProductImageUrl(product.image)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Package className="m-3 h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{product.name}</p>
                  <p className="text-xs text-slate-500">{product.quantity.toLocaleString()} {t('units sold')}</p>
                </div>
                <p className="text-right text-sm font-medium text-slate-700 dark:text-slate-200">{formatMoney(product.revenue)}</p>
              </div>
            )) : (
              <p className="py-12 text-center text-sm text-slate-500">{t('No products sold on this day.')}</p>
            )}
          </div>
        </Section>

        {showStockAlerts && (
          <Section
            title={t('Stock alerts')}
            subtitle={`${outOfStockCount} ${t('out of stock')} · ${stockAlerts.length} ${t('alerts shown')}`}
            action={onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('stock')}
                className="text-sm font-semibold text-primary-600 hover:text-primary-700"
              >
                {t('Manage')}
              </button>
            )}
          >
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stockAlerts.length ? stockAlerts.map((item) => {
                const quantity = Number(item.current_quantity || 0);
                const isOut = quantity <= 0;
                return (
                  <div key={item.item_id} className="flex items-center gap-3 px-5 py-3">
                    <span className={`rounded-lg p-2 ${isOut ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300' : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                      <AlertTriangle className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{item.item_name}</p>
                      <p className="text-xs text-slate-500">{isOut ? t('Out of stock') : t('Low stock')}</p>
                    </div>
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {quantity.toLocaleString()} / {Number(item.low_stock_alert || 0).toLocaleString()}
                    </span>
                  </div>
                );
              }) : (
                <p className="py-12 text-center text-sm text-slate-500">{t('No stock alerts. Inventory looks good.')}</p>
              )}
            </div>
          </Section>
        )}
      </div>

      <Section
        title={t('Orders for this day')}
        subtitle={`${dailyData.orders.length.toLocaleString()} ${t('transactions')}`}
        action={onNavigate && user?.role !== 'admin' && (
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-sm font-semibold text-primary-600 hover:text-primary-700"
          >
            {t('View all orders')}
          </button>
        )}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">{t('Order')}</th>
                <th className="px-5 py-3 font-semibold">{t('Customer')}</th>
                <th className="px-5 py-3 font-semibold">{t('Items')}</th>
                <th className="px-5 py-3 font-semibold">{t('Payment')}</th>
                <th className="px-5 py-3 text-right font-semibold">{t('Total')}</th>
                <th className="px-5 py-3 text-right font-semibold">{t('Time')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyData.orders.length ? dailyData.orders.map(({ order_process: order, items: orderItems = [] }) => {
                const customer = order.customer_id == null
                  ? null
                  : dailyData.customersById.get(String(order.customer_id));
                const customerName = customer
                  ? `${customer.first_name || ''} ${customer.last_name || ''}`.trim()
                  : t('Walk-in Customer');
                const quantity = orderItems.reduce((sum, line) => sum + Number(line.quantity || 0), 0);
                return (
                  <tr key={order.order_process_id} className="text-sm hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-semibold text-slate-800 dark:text-slate-100">
                      #{order.order_process_id}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{customerName || t('Walk-in Customer')}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{quantity.toLocaleString()}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{t(paymentLabel(order.payment_method))}</td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-800 dark:text-slate-100">
                      {formatMoney(order.total_amount)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-500">{formatDateTime(order.created_at)}</td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    {t('No orders recorded for this day.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
};

export default Dashboard;
