import React, { useState } from 'react';
import { Search, Filter, Eye, Download, RefreshCcw, MoreHorizontal, Calendar, CheckCircle, Clock, XCircle, ArrowUpDown, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { API } from '../services/appService';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductContext';
import ReceiptPreviewModal from '../components/pos/ReceiptPreviewModal';
import { showToast } from '../utils/notifications';

const StatusBadge = ({ status }) => {
    const styles = {
        Completed: 'bg-green-50 text-green-700 border-green-100',
        Processing: 'bg-amber-50 text-amber-700 border-amber-100',
        Refunded: 'bg-slate-100 text-slate-700 border-slate-200',
        Cancelled: 'bg-red-50 text-red-700 border-red-100',
    };

    const icons = {
        Completed: CheckCircle,
        Processing: Clock,
        Refunded: RefreshCcw,
        Cancelled: XCircle,
    };

    const Icon = icons[status] || Clock;

    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${styles[status] || styles.Processing}`}>
            <Icon className="w-3.5 h-3.5" />
            {status}
        </span>
    );
};

const toDateInputValue = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export default function OrdersPage() {
    const [activeTab, setActiveTab] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [customerFilter, setCustomerFilter] = useState('all');
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const { candidateAllData } = useProducts();
    const [selectedReceipt, setSelectedReceipt] = useState(null);

    React.useEffect(() => {
        const fetchOrders = async () => {
            try {
                const data = await API.getOrders(user?.candidate_id);
                if (data && data.success) {
                    const formatted = data.data.map(o => ({
                        id: `#ORD-${o.order_process_id}`,
                        processId: o.order_process_id,
                        customerId: o.customer_id,
                        customer: o.customer_name || 'Walk-in Customer',
                        createdAt: o.created_at,
                        items: o.total_items || 0,
                        total: o.total_amount || 0,
                        discount: Number(o.item_discount_amount || 0) + Number(o.discount_amount || 0),
                        discountType: o.discount_type || 'none',
                        discountValue: Number(o.discount_value || 0),
                        paid: Number(o.paid_amount || 0),
                        balance: Math.max(Number(o.total_amount || 0) - Number(o.paid_amount || 0), 0),
                        cashReceived: Number(o.cash_received || 0),
                        change: Number(o.change_amount || 0),
                        status: o.status_id === 1 ? 'Completed' : 'Processing',
                        date: new Date(o.created_at).toLocaleDateString(),
                        payment: o.payment_method || 'Cash'
                    }));
                    setOrders(formatted);
                }
            } catch (err) {
                console.error("Failed to fetch orders", err);
            } finally {
                setLoading(false);
            }
        };
        fetchOrders();
    }, [user?.candidate_id]);

    const orderEntries = candidateAllData?.orders || [];
    const customers = candidateAllData?.customers || [];
    const displayedOrders = orders.map((order) => {
        const entry = orderEntries.find(
            ({ order_process: process }) => String(process?.order_process_id) === String(order.processId),
        );
        const customer = customers.find(
            (item) => String(item.customer_id) === String(order.customerId),
        );
        const customerName = customer
            ? `${customer.first_name || ''} ${customer.last_name || ''}`.trim()
            : '';

        return {
            ...order,
            customer: customerName || order.customer,
            detailsAvailable: Boolean(entry?.order_process),
        };
    });

    const openOrderDetails = (order) => {
        const entry = orderEntries.find(
            ({ order_process: process }) => String(process?.order_process_id) === String(order.processId),
        );
        const process = entry?.order_process;
        if (!process) {
            showToast('error', 'Order details are not available yet. Please try again in a moment.');
            return;
        }

        const total = Number(process.total_amount || 0);
        const paid = Number(process.paid_amount ?? (process.payment_method === 'loan' ? 0 : total));
        const createdAt = process.created_at ? new Date(process.created_at) : new Date();
        const customer = customers.find(
            (item) => String(item.customer_id) === String(process.customer_id),
        ) || null;
        const cashierName = Number(process.casior_id) === Number(user?.casior_id)
            ? user?.name
            : `Cashier #${process.casior_id}`;

        setSelectedReceipt({
            orderId: process.order_process_id,
            items: Array.isArray(entry.items) ? entry.items : [],
            orderTotal: total,
            subtotalAmount: Number(process.subtotal_amount ?? total),
            itemDiscountAmount: Number(process.item_discount_amount || 0),
            discountType: process.discount_type || 'none',
            discountValue: Number(process.discount_value || 0),
            discountAmount: Number(process.discount_amount || 0),
            grandTotal: total,
            cashPaidAmount: paid,
            cashReceived: Number(process.cash_received ?? paid),
            changeDue: Number(process.change_amount || 0),
            remainingBalance: Math.max(total - paid, 0),
            paymentMethod: process.payment_method || 'cash',
            user: { name: cashierName || 'Admin' },
            storeProfile: candidateAllData?.candidate || user,
            customer,
            orderStatus: process.status_id === 1 ? 'Completed' : 'Processing',
            date: createdAt.toLocaleDateString('en-CA'),
            time: createdAt.toLocaleTimeString('en-US', { hour12: true }),
        });
    };

    React.useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, searchTerm, dateFrom, dateTo, customerFilter]);

    const filteredOrders = displayedOrders.filter(order => {
        const matchesTab = activeTab === 'All' || order.status === activeTab;
        const matchesSearch = (order.customer || '').toLowerCase().includes(searchTerm.toLowerCase()) || (order.id || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCustomer = customerFilter === 'all'
            || (customerFilter === 'walk-in'
                ? order.customerId == null
                : String(order.customerId) === customerFilter);
        const orderDate = toDateInputValue(order.createdAt);
        const matchesDateFrom = !dateFrom || (orderDate && orderDate >= dateFrom);
        const matchesDateTo = !dateTo || (orderDate && orderDate <= dateTo);
        return matchesTab && matchesSearch && matchesCustomer && matchesDateFrom && matchesDateTo;
    });
    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
    const page = Math.min(currentPage, totalPages);
    const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4));
    const pageNumbers = Array.from(
        { length: Math.min(5, totalPages) },
        (_, index) => firstPage + index,
    );
    const visibleOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);
    const showingStart = filteredOrders.length ? (page - 1) * pageSize + 1 : 0;
    const showingEnd = Math.min(page * pageSize, filteredOrders.length);

    if (loading) {
        return <div className="p-8 text-center text-slate-500">Loading orders...</div>;
    }


    return (
        <div className="p-2 max-w-[1200px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Orders Management</h1>
                    <p className="text-slate-500 text-sm mt-1">View and manage customer orders and transactions.</p>
                </div>
                <div className="flex gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors shadow-sm">
                        <Download className="w-4 h-4" /> Export
                    </button>
                    <button
                        aria-expanded={filtersOpen}
                        onClick={() => setFiltersOpen(open => !open)}
                        className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 transition-colors shadow-lg shadow-primary-500/25"
                    >
                        <Filter className="w-4 h-4" /> Filter
                    </button>
                </div>
            </div>

            {/* Controls & Metrics */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
                <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">

                    <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 custom-scrollbar no-scrollbar">
                        {['All', 'Completed', 'Processing', 'Refunded', 'Cancelled'].map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${activeTab === tab
                                    ? 'bg-slate-800 text-white shadow-md shadow-slate-800/20'
                                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                                    }`}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full md:w-72">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search order ID or customer..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                        />
                    </div>
                </div>

                {filtersOpen && (
                    <div className="grid gap-4 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1fr)_minmax(150px,1fr)_minmax(150px,1fr)_auto]">
                        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-500">
                            Customer
                            <select
                                value={customerFilter}
                                onChange={(event) => setCustomerFilter(event.target.value)}
                                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                            >
                                <option value="all">All customers</option>
                                <option value="walk-in">Walk-in customers</option>
                                {customers.map(customer => (
                                    <option key={customer.customer_id} value={String(customer.customer_id)}>
                                        {[customer.first_name, customer.last_name].filter(Boolean).join(' ')}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-500">
                            From
                            <input
                                type="date"
                                value={dateFrom}
                                max={dateTo || undefined}
                                onChange={(event) => setDateFrom(event.target.value)}
                                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                            />
                        </label>
                        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-500">
                            To
                            <input
                                type="date"
                                value={dateTo}
                                min={dateFrom || undefined}
                                onChange={(event) => setDateTo(event.target.value)}
                                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-700 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                setCustomerFilter('all');
                                setDateFrom('');
                                setDateTo('');
                            }}
                            disabled={customerFilter === 'all' && !dateFrom && !dateTo}
                            className="self-end rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Clear filters
                        </button>
                    </div>
                )}

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 border-b border-slate-100 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                                <th className="py-4 px-6 w-10">
                                    <input type="checkbox" className="rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
                                </th>
                                <th className="py-4 px-6 cursor-pointer hover:text-slate-700 group">
                                    <div className="flex items-center gap-1">Order ID <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50" /></div>
                                </th>
                                <th className="py-4 px-6">Customer</th>
                                <th className="py-4 px-6">Date</th>
                                <th className="py-4 px-6">Total</th>
                                <th className="py-4 px-6">Discount</th>
                                <th className="py-4 px-6">Paid / Due</th>
                                <th className="py-4 px-6">Cash / Change</th>
                                <th className="py-4 px-6">Payment</th>
                                <th className="py-4 px-6">Status</th>
                                <th className="py-4 px-6 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {visibleOrders.map((order) => (
                                <tr
                                    key={order.id}
                                    onClick={() => openOrderDetails(order)}
                                    className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                                    title="Click to view order details and bill"
                                >
                                    <td className="py-4 px-6">
                                        <input type="checkbox" onClick={(event) => event.stopPropagation()} className="rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
                                    </td>
                                    <td className="py-4 px-6 font-medium text-slate-800">{order.id}</td>
                                    <td className="py-4 px-6">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-100 to-slate-200 flex items-center justify-center text-xs font-bold text-slate-600 shadow-sm border border-white">
                                                {order.customer.charAt(0)}
                                            </div>
                                            <span className="text-sm font-medium text-slate-700">{order.customer}</span>
                                        </div>
                                    </td>
                                    <td className="py-4 px-6 text-sm text-slate-500">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-3.5 h-3.5 opacity-70" /> {order.date}
                                        </div>
                                    </td>
                                    <td className="py-4 px-6 font-semibold text-slate-800">RS {order.total.toFixed(2)}</td>
                                    <td className="py-4 px-6 text-sm text-emerald-700">
                                        {order.discount > 0 ? (
                                            <>
                                                <span>- RS {order.discount.toFixed(2)}</span>
                                                {order.discountType !== 'none' && (
                                                    <span className="block text-xs text-slate-500">
                                                        {order.discountType === 'percentage'
                                                            ? `${order.discountValue}%`
                                                            : 'Fixed'}
                                                    </span>
                                                )}
                                            </>
                                        ) : '—'}
                                    </td>
                                    <td className="py-4 px-6 text-sm">
                                        <span className="font-medium text-slate-700">RS {order.paid.toFixed(2)}</span>
                                        {order.balance > 0 && (
                                            <span className="block text-xs text-amber-700">Due RS {order.balance.toFixed(2)}</span>
                                        )}
                                    </td>
                                    <td className="py-4 px-6 text-sm text-slate-600">
                                        {order.cashReceived > 0 ? (
                                            <>
                                                <span>RS {order.cashReceived.toFixed(2)}</span>
                                                {order.change > 0 && (
                                                    <span className="block text-xs text-emerald-700">Change RS {order.change.toFixed(2)}</span>
                                                )}
                                            </>
                                        ) : '—'}
                                    </td>
                                    <td className="py-4 px-6 text-sm text-slate-500">{order.payment}</td>
                                    <td className="py-4 px-6">
                                        <StatusBadge status={order.status} />
                                    </td>
                                    <td className="py-4 px-6 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                aria-label={`View details for ${order.id}`}
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    openOrderDetails(order);
                                                }}
                                                className="p-2 hover:bg-white hover:shadow-sm rounded-lg border border-transparent hover:border-slate-100 text-slate-400 hover:text-primary-600 transition-all"
                                            >
                                                <Eye className="w-4 h-4" />
                                            </button>
                                            <button
                                                aria-label={`Open bill for ${order.id}`}
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    openOrderDetails(order);
                                                }}
                                                className="p-2 hover:bg-white hover:shadow-sm rounded-lg border border-transparent hover:border-slate-100 text-slate-400 hover:text-slate-800 transition-all"
                                            >
                                                <FileText className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {visibleOrders.length === 0 && (
                        <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                            <Search className="w-12 h-12 mb-3 opacity-20" />
                            <p>No orders found matching your criteria.</p>
                        </div>
                    )}
                </div>

                {/* Footer / Pagination */}
                <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-sm text-slate-500">
                        Showing <span className="font-medium text-slate-800">{showingStart}-{showingEnd}</span> of <span className="font-medium text-slate-800">{filteredOrders.length}</span> orders
                    </span>

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                        <button
                            aria-label="Previous page"
                            onClick={() => setCurrentPage(page - 1)}
                            disabled={page === 1}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-700 hover:border-slate-300 transition-all disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        {pageNumbers.map(pageNumber => (
                            <button
                                key={pageNumber}
                                aria-label={`Page ${pageNumber}`}
                                aria-current={pageNumber === page ? 'page' : undefined}
                                onClick={() => setCurrentPage(pageNumber)}
                                className={`w-8 h-8 flex items-center justify-center rounded-lg border text-sm transition-all ${
                                    pageNumber === page
                                        ? 'border-primary-600 bg-primary-600 text-white shadow-sm shadow-primary-500/20'
                                        : 'border-slate-200 bg-white text-slate-600 hover:text-primary-600 hover:border-primary-200'
                                }`}
                            >
                                {pageNumber}
                            </button>
                        ))}
                        <button
                            aria-label="Next page"
                            onClick={() => setCurrentPage(page + 1)}
                            disabled={page === totalPages}
                            className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-700 hover:border-slate-300 transition-all disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
            <ReceiptPreviewModal
                isOpen={Boolean(selectedReceipt)}
                onClose={() => setSelectedReceipt(null)}
                orderData={selectedReceipt}
                isHistorical
            />
        </div>
    );
}
