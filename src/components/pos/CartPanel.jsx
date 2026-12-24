import React, { useState, useCallback } from 'react';
import { Trash2, Plus, Minus, CreditCard, Banknote, Printer, CheckCircle, User, Search, X, UserPlus, Wallet } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { API } from '../../services/appService';
import ReceiptPreviewModal from './ReceiptPreviewModal';
import clsx from 'clsx';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useProducts } from '../../context/ProductContext';
import { useLanguage } from '../../context/LanguageContext';

const CheckoutModal = ({
    isOpen,
    onClose,
    orderTotal,
    previousBalance,
    subtotal,
    itemDiscount,
    discountType,
    discountValue,
    discountAmount,
    cart,
    onComplete,
}) => {

    const { setRefreshTrigger } = useProducts();
    const { t } = useLanguage();

    const [paymentMethod, setPaymentMethod] = useState('cash');
    const { selectedCustomer } = useCart();
    const { user } = useAuth();
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState(null);
    const [cashiers, setCashiers] = useState([]);
    const [selectedCashierId, setSelectedCashierId] = useState('');
    const [cashiersLoading, setCashiersLoading] = useState(false);
    const [cashPaymentType, setCashPaymentType] = useState('full'); // 'full' or 'partial'
    const grandTotal = orderTotal;
    const [cashReceived, setCashReceived] = useState(String(grandTotal));

    React.useEffect(() => {
        if (isOpen) {
            setPaymentMethod('cash');
            setCashReceived(String(orderTotal));
            setCashPaymentType('full');
        }
    }, [isOpen, orderTotal]);

    React.useEffect(() => {
        if (!isOpen || user?.role !== 'super_admin') return undefined;

        let isActive = true;
        setSelectedCashierId('');
        setCashiersLoading(true);
        API.getEmployees(user.candidate_id)
            .then((response) => {
                if (!response?.success || !Array.isArray(response.data)) {
                    throw new Error(response?.message || 'Unable to load cashiers.');
                }
                if (isActive) {
                    setCashiers(response.data.filter(employee => Number(employee.status_id) === 1));
                }
            })
            .catch((fetchError) => {
                console.error('Failed to load cashiers for checkout', fetchError);
                if (isActive) setError(fetchError.message || 'Unable to load cashiers.');
            })
            .finally(() => {
                if (isActive) setCashiersLoading(false);
            });

        return () => {
            isActive = false;
        };
    }, [isOpen, user?.candidate_id, user?.role]);

    if (!isOpen) return null;

    const handlePayment = async () => {
        const tenderedCash = Number(cashReceived);
        const amountPaid = paymentMethod === 'loan'
            ? 0
            : paymentMethod === 'cash'
                ? Math.min(Number.isFinite(tenderedCash) ? tenderedCash : 0, orderTotal)
                : orderTotal;
        const cashierId = user?.casior_id || selectedCashierId;
        if (!cashierId) {
            setError('Select the cashier handling this sale.');
            return;
        }
        if (paymentMethod === 'cash') {
            if (!Number.isFinite(tenderedCash) || tenderedCash < 0) {
                setError('Enter a valid cash received amount.');
                return;
            }
            if (cashPaymentType === 'full' && amountPaid < orderTotal) {
                setError('Cash received is less than the total. Choose partial payment or enter enough cash.');
                return;
            }
            if (cashPaymentType === 'partial' && amountPaid <= 0) {
                setError('Enter the cash amount received.');
                return;
            }
        }
        if (paymentMethod === 'loan' && !selectedCustomer) {
            setError('Select a customer before creating an outstanding balance.');
            return;
        }
        if (amountPaid < orderTotal && !selectedCustomer) {
            setError('Select a customer before creating an outstanding balance.');
            return;
        }

        setIsProcessing(true);
        setError(null);

        try {
            const refinedPaymentMethod = paymentMethod === 'cash'
                ? amountPaid < orderTotal ? 'partial_cash' : 'cash'
                : paymentMethod;
            const actualCashReceived = paymentMethod === 'cash' ? tenderedCash : 0;
            const changeDue = paymentMethod === 'cash' ? Math.max(actualCashReceived - orderTotal, 0) : 0;
            const orderData = {
                candidate_id: user?.candidate_id || 1,
                casior_id: Number(cashierId),
                customer_id: selectedCustomer ? selectedCustomer.customer_id : null,
                total_amount: orderTotal,
                paid_amount: amountPaid,
                subtotal_amount: subtotal,
                item_discount_amount: itemDiscount,
                discount_type: discountType,
                discount_value: discountValue,
                discount_amount: discountAmount,
                cash_received: actualCashReceived,
                change_amount: changeDue,
                payment_method: refinedPaymentMethod,
                status_id: 1, // Completed
                items: cart.map(item => ({
                    item_id:  parseInt(item.id),
                    item_name: item.name,
                    quantity: item.quantity,
                    price: item.price,
                    discount: item.discount || 0,
                }))
            };

            const response = await API.saveOrder(orderData);

            if (response.success) {
                const orderId = response.data?.order_process_id || 'N/A';
                const persistedTotal = Number(response.data?.total_amount ?? orderTotal);
                const persistedPaid = Number(response.data?.paid_amount ?? amountPaid);
                const persistedCashReceived = Number(response.data?.cash_received ?? actualCashReceived);
                const persistedChange = Number(response.data?.change_amount ?? changeDue);

                const receiptData = {
                    orderId: orderId,
                    items: orderData.items,
                    orderTotal: persistedTotal,
                    subtotalAmount: subtotal,
                    itemDiscountAmount: itemDiscount,
                    discountType: discountType,
                    discountValue: discountValue,
                    discountAmount: discountAmount,
                    previousBalance: previousBalance,
                    grandTotal: persistedTotal,
                    cashReceived: persistedCashReceived,
                    cashPaidAmount: persistedPaid,
                    changeDue: persistedChange,
                    remainingBalance: Number(response.data?.remaining_balance ?? Math.max(persistedTotal - persistedPaid, 0)),
                    paymentMethod: refinedPaymentMethod,
                    user: user,
                    customer: selectedCustomer
                };

                onComplete({
                    paymentMethod: refinedPaymentMethod,
                    orderId: orderId,
                    receiptData: receiptData
                });
            } else {
                setError(response.message || "Failed to save order");
            }
        } catch (err) {
            setError(err?.message || "Failed to process payment. Please try again.");
            console.error(err);
        } finally {
            refreshProducts();
            setIsProcessing(false);
        }
    };

    const refreshProducts = () => {
    setRefreshTrigger(prev => !prev); 
  };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white text-slate-900 rounded-2xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-y-auto relative">
                <div className="p-6 border-b border-slate-100">
                    <h2 className="text-xl font-bold text-slate-800">Payment</h2>
                    <p className="text-sm text-slate-500">{t('Choose a payment method')}</p>
                </div>

                <div className="p-6 space-y-6">
                    <div className="text-center py-4 bg-primary-50 rounded-xl border border-primary-100 border-dashed">
                        <p className="text-slate-500 text-sm mb-1">{t('Grand Total')}</p>
                        <p className="text-4xl font-bold text-primary-600">RS {grandTotal.toFixed(2)}</p>
                        {itemDiscount + discountAmount > 0 && (
                            <p className="mt-1 text-xs font-medium text-emerald-700">
                                {t('Discount applied')}: RS {(itemDiscount + discountAmount).toFixed(2)}
                            </p>
                        )}
                        {previousBalance > 0 && (
                            <p className="text-[10px] text-slate-400 mt-1 font-bold italic">
                                (Ordered: RS {orderTotal.toFixed(2)} + Prev: RS {previousBalance.toFixed(2)})
                            </p>
                        )}
                    </div>

                    {user?.role === 'super_admin' && (
                        <div>
                            <label htmlFor="checkout-cashier" className="block text-xs font-bold text-slate-500 mb-2">
                                Cashier handling this sale
                            </label>
                            <select
                                id="checkout-cashier"
                                value={selectedCashierId}
                                onChange={(event) => {
                                    setSelectedCashierId(event.target.value);
                                    setError(null);
                                }}
                                disabled={cashiersLoading || cashiers.length === 0}
                                className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm disabled:bg-slate-100"
                            >
                                <option value="">
                                    {cashiersLoading ? 'Loading cashiers...' : 'Select cashier'}
                                </option>
                                {cashiers.map((cashier) => (
                                    <option key={cashier.casior_id} value={cashier.casior_id}>
                                        {cashier.first_name} {cashier.last_name || ''}
                                    </option>
                                ))}
                            </select>
                            {!cashiersLoading && cashiers.length === 0 && (
                                <p className="mt-2 text-xs text-red-600">
                                    Add an active cashier before processing a sale.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { id: 'card', label: 'Card', icon: CreditCard },
                            { id: 'cash', label: 'Cash', icon: Banknote },
                            { id: 'loan', label: 'Loan', icon: Wallet },
                        ].map((method) => (
                            <button
                                key={method.id}
                                onClick={() => {
                                    setPaymentMethod(method.id);
                                    setError(null);
                                }}
                                className={clsx(
                                    "flex flex-col items-center justify-center p-4 rounded-xl border transition-all duration-200",
                                    paymentMethod === method.id
                                        ? "bg-slate-900 text-white border-slate-900 shadow-lg"
                                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                                )}
                            >
                                <method.icon className="w-6 h-6 mb-2" />
                                <span className="text-xs font-medium">{method.label}</span>
                            </button>
                        ))}
                    </div>

                    {paymentMethod === 'cash' && (
                        <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                            <div className="flex p-1 bg-slate-100 rounded-xl">
                                <button
                                    onClick={() => {
                                        setCashPaymentType('full');
                                        setCashReceived(String(grandTotal));
                                        setError(null);
                                    }}
                                    className={clsx(
                                        "flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all",
                                        cashPaymentType === 'full'
                                            ? "bg-white text-slate-800 shadow-sm"
                                            : "text-slate-500 hover:text-slate-700"
                                    )}
                                >
                                    {t('Full Payment')}
                                </button>
                                <button
                                    onClick={() => {
                                        setCashPaymentType('partial');
                                        setError(null);
                                    }}
                                    className={clsx(
                                        "flex-1 py-2 px-4 rounded-lg text-sm font-bold transition-all",
                                        cashPaymentType === 'partial'
                                            ? "bg-white text-slate-800 shadow-sm"
                                            : "text-slate-500 hover:text-slate-700"
                                    )}
                                >
                                    {t('Partial Payment')}
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {[grandTotal, Math.ceil(grandTotal / 100) * 100, Math.ceil(grandTotal / 500) * 500]
                                    .filter((amount, index, amounts) => amounts.indexOf(amount) === index)
                                    .map((amount, index) => (
                                        <button
                                            key={`${amount}-${index}`}
                                            type="button"
                                            onClick={() => {
                                                setCashReceived(amount.toFixed(2));
                                                setError(null);
                                            }}
                                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-primary-300 hover:text-primary-700"
                                        >
                                            {index === 0 ? t('Exact amount') : `RS ${amount.toFixed(2)}`}
                                        </button>
                                    ))}
                            </div>

                            <div className="space-y-3">
                                    <div className="relative">
                                        <p className="text-xs font-bold text-slate-500 mb-1.5 ml-1">{t('Cash received')}</p>
                                        <div className="relative">
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">RS</span>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                value={cashReceived}
                                                onChange={(event) => {
                                                    const value = event.target.value;
                                                    if (/^\d*(\.\d{0,2})?$/.test(value)) {
                                                        setCashReceived(value);
                                                    }
                                                }}
                                                aria-label={t('Cash received')}
                                                autoComplete="off"
                                                className="w-full pl-12 pr-4 py-3 bg-slate-50 text-slate-900 placeholder:text-slate-400 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 font-bold text-lg"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                            <p className="text-[11px] font-semibold text-slate-500">{t('Change due')}</p>
                                            <p className="mt-1 font-bold text-emerald-700">
                                                RS {Math.max((Number(cashReceived) || 0) - grandTotal, 0).toFixed(2)}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                                            <p className="text-[11px] font-semibold text-amber-700">{t('Remaining balance')}</p>
                                            <p className="mt-1 font-bold text-amber-800">
                                                RS {Math.max(grandTotal - Math.min(Number(cashReceived) || 0, grandTotal), 0).toFixed(2)}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                        </div>
                    )}

                    {(paymentMethod === 'loan' || (paymentMethod === 'cash' && cashPaymentType === 'partial')) && (
                        <div className={clsx(
                            "p-4 rounded-xl border flex items-center justify-between transition-all",
                            selectedCustomer ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200 animate-pulse"
                        )}>
                            <div className="flex items-center gap-3">
                                <div className={clsx(
                                    "p-2 rounded-lg",
                                    selectedCustomer ? "bg-amber-100 text-amber-600" : "bg-red-100 text-red-600"
                                )}>
                                    <User className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-slate-500 uppercase">{t('Confirm Customer')}</p>
                                    <p className={clsx(
                                        "font-bold text-sm",
                                        selectedCustomer ? "text-slate-900" : "text-red-600"
                                    )}>
                                        {selectedCustomer ? `${selectedCustomer.first_name} ${selectedCustomer.last_name || ''}` : "Walk-in Customer"}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="p-3 bg-red-50 border border-red-100 rounded-xl flex items-center gap-2 text-red-600 slide-in-from-top-2 animate-in duration-200">
                            <X className="w-4 h-4 shrink-0" />
                            <p className="text-xs font-bold">{t(error)}</p>
                        </div>
                    )}
                </div>

                <div className="p-6 border-t border-slate-100 bg-slate-50">
                    <button
                        onClick={handlePayment}
                        disabled={isProcessing}
                        className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-lg shadow-lg shadow-primary-500/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                    >
                        {isProcessing ? (
                            <span className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                {t('Confirm Payment')} <CheckCircle className="w-5 h-5" />
                            </>
                        )}
                    </button>
                    <button
                        onClick={onClose}
                        disabled={isProcessing}
                        className="w-full mt-3 py-3 text-slate-500 hover:text-slate-800 font-medium text-sm text-center"
                    >
                        {t('Cancel Transaction')}
                    </button>
                </div>
            </div>
        </div>
    );
};

const CartPanel = ({ onReceiptClose }) => {
    const { t } = useLanguage();
    const { user } = useAuth();
    const {
        cart,
        removeFromCart,
        updateQuantity,
        calculateTotal,
        clearCart,
        selectedCustomer,
        setSelectedCustomer,
        orderDiscountType,
        setOrderDiscountType,
        orderDiscountValue,
        setOrderDiscountValue,
    } = useCart();
    const {
        total,
        subtotal,
        itemDiscount,
        discountType,
        discountValue,
        discountAmount,
        previousBalance,
        finalTotal,
    } = calculateTotal();
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [lastOrderData, setLastOrderData] = useState(null);

    // Customer Selection State
    const [isCustomerSearchOpen, setIsCustomerSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [customers, setCustomers] = useState([]);
    const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);

    const fetchCustomers = useCallback(async () => {
        setIsLoadingCustomers(true);
        try {
            const response = await API.getCustomers(user?.candidate_id);
            if (response.success) {
                setCustomers(response.data);
            }
        } catch (err) {
            console.error("Failed to fetch customers", err);
        } finally {
            setIsLoadingCustomers(false);
        }
    }, [user?.candidate_id]);

    // Auto-refresh customer data on mount to get latest balances
    React.useEffect(() => {
        fetchCustomers();
    }, [fetchCustomers]);

    const filteredCustomers = customers.filter(c =>
        `${c.first_name} ${c.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.phone_number && c.phone_number.includes(searchQuery))
    );

    const handleSelectCustomer = (customer) => {
        setSelectedCustomer(customer);
        setIsCustomerSearchOpen(false);
        setSearchQuery('');
    };

    const toggleCustomerSearch = () => {
        if (!isCustomerSearchOpen && customers.length === 0) {
            fetchCustomers();
        }
        setIsCustomerSearchOpen(!isCustomerSearchOpen);
    };

    return (
        <div className="flex h-full flex-col overflow-hidden rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl relative z-30 md:rounded-l-2xl md:rounded-t-none md:border-l md:border-t-0">
            <div className="p-4 border-b border-slate-100">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-baseline gap-2">
                        <h2 className="font-bold text-lg text-slate-800">{t('Current Order')}</h2>
                    </div>
                    <button
                        onClick={clearCart}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Clear Cart"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>

                {/* Customer Selector */}
                <div className="relative">
                    {!selectedCustomer ? (
                        <div className="w-full py-2 px-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs flex items-center justify-between">
                            <div className="flex items-center gap-2 text-emerald-700">
                                <User className="w-3.5 h-3.5" />
                                <span className="font-bold">Walk-in Customer</span>
                            </div>
                            <button
                                onClick={toggleCustomerSearch}
                                className="flex items-center gap-1 text-primary-700 font-bold hover:text-primary-800"
                            >
                                <UserPlus className="w-3.5 h-3.5" />
                                {t('Add Customer')}
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between p-2 bg-primary-50 border border-primary-200 rounded-lg animate-in fade-in zoom-in duration-300">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center shrink-0">
                                    <User className="w-4 h-4 text-primary-600" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-slate-800 truncate leading-tight">
                                        {selectedCustomer.first_name} {selectedCustomer.last_name}
                                    </p>
                                    <p className="text-[10px] font-bold mt-0.5 leading-none">
                                        Bal: <span className={parseFloat(selectedCustomer.loan_balance || 0) > 0 ? "text-red-500" : "text-green-600"}>
                                            RS {parseFloat(selectedCustomer.loan_balance || 0).toFixed(2)}
                                        </span>
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedCustomer(null)}
                                title="Remove customer and use walk-in sale"
                                aria-label="Remove customer and use walk-in sale"
                                className="px-2 py-1 flex items-center gap-1 hover:bg-primary-200 text-primary-600 rounded-md transition-colors text-[10px] font-bold"
                            >
                                Walk-in
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}

                    {/* Customer Search Dropdown */}
                    <AnimatePresence>
                        {isCustomerSearchOpen && (
                            <Motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden"
                            >
                                <div className="p-3 border-b border-slate-100">
                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input
                                            autoFocus
                                            type="text"
                                            placeholder={t('Search by name or phone...')}
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                                        />
                                    </div>
                                </div>
                                <div className="max-h-60 overflow-y-auto custom-scrollbar">
                                    {isLoadingCustomers ? (
                                        <div className="p-8 flex justify-center">
                                            <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
                                        </div>
                                    ) : filteredCustomers.length > 0 ? (
                                        filteredCustomers.map(customer => (
                                            <button
                                                key={customer.customer_id}
                                                onClick={() => handleSelectCustomer(customer)}
                                                className="w-full p-3 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left"
                                            >
                                                <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center">
                                                    <User className="w-4 h-4 text-slate-500" />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-sm font-bold text-slate-800">{customer.first_name} {customer.last_name}</p>
                                                    <p className="text-xs text-slate-500">{customer.phone_number || "No phone"}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Balance</p>
                                                    <p className={clsx(
                                                        "text-xs font-bold",
                                                        parseFloat(customer.loan_balance || 0) > 0 ? "text-red-500" : "text-green-600"
                                                    )}>
                                                        RS {parseFloat(customer.loan_balance || 0).toFixed(2)}
                                                    </p>
                                                </div>
                                            </button>
                                        ))
                                    ) : (
                                        <div className="p-8 text-center text-slate-500">
                                            <p className="text-sm">{t('No customers found')}</p>
                                        </div>
                                    )}
                                </div>
                            </Motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {cart.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-60">
                        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                            <Printer className="w-10 h-10" />
                        </div>
                        <p className="font-medium">{t('Cart is empty')}</p>
                        <p className="text-xs">{t('Scan items or select from grid')}</p>
                    </div>
                ) : (
                    <AnimatePresence initial={false}>
                        {cart.map((item) => (
                            <Motion.div
                                key={item.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: -50 }}
                                className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-100 group"
                            >
                                <div className="w-10 h-10 bg-white rounded-md overflow-hidden border border-slate-200 shrink-0">
                                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                </div>

                                <div className="flex-1 min-w-0">
                                    <h4 className="font-bold text-slate-800 text-[13px] truncate leading-tight">{item.name}</h4>
                                    <p className="text-[11px] text-primary-600 font-black mt-0.5">
                                        RS {(Math.max(item.price - (Number(item.discount) || 0), 0)).toFixed(2)} {t('each')}
                                    </p>
                                    {Number(item.discount) > 0 && (
                                        <p className="text-[10px] font-medium text-emerald-700">
                                            {t('Discount')}: RS {Number(item.discount).toFixed(2)} / {t('unit')}
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5 bg-white rounded-md border border-slate-200 p-0.5 shadow-sm">
                                    <button
                                        onClick={() => updateQuantity(item.id, -1)}
                                        className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-100 text-slate-600 transition-colors"
                                    >
                                        <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="w-4 text-center text-xs font-black text-slate-800">{item.quantity}</span>
                                    <button
                                        onClick={() => updateQuantity(item.id, 1)}
                                        disabled={item.quantity >= item.stock}
                                        className={clsx(
                                            "w-5 h-5 flex items-center justify-center rounded shadow-sm transition-colors",
                                            item.quantity >= item.stock 
                                                ? "bg-slate-200 text-slate-400 cursor-not-allowed" 
                                                : "bg-slate-900 text-white hover:bg-slate-800"
                                        )}
                                    >
                                        <Plus className="w-2.5 h-2.5" />
                                    </button>
                                </div>
                                <button
                                    onClick={() => removeFromCart(item.id)}
                                    title={t('Remove item')}
                                    aria-label={t('Remove item')}
                                    className="p-1.5 text-slate-400 hover:text-red-500 rounded-md"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </Motion.div>
                        ))}
                    </AnimatePresence>
                )}
            </div>

            <div className="px-4 py-3 bg-white border-t border-slate-200 shadow-[0_-5px_20px_rgba(0,0,0,0.02)] z-10">
                <div className="space-y-1.5 mb-3">
                    <div className="flex justify-between text-xs text-slate-500">
                        <span>{t('Subtotal')}</span>
                        <span>RS {subtotal.toFixed(2)}</span>
                    </div>
                    {itemDiscount > 0 && (
                        <div className="flex justify-between text-xs text-emerald-700">
                            <span>{t('Product discounts')}</span>
                            <span>- RS {itemDiscount.toFixed(2)}</span>
                        </div>
                    )}
                    <div className="grid grid-cols-[1fr_auto] items-center gap-2 py-1">
                        <label htmlFor="order-discount-type" className="text-xs font-medium text-slate-600">
                            {t('Order discount')}
                        </label>
                        <div className="flex items-center gap-2">
                            <select
                                id="order-discount-type"
                                value={orderDiscountType}
                                onChange={(event) => {
                                setOrderDiscountType(event.target.value);
                                if (event.target.value === 'none') setOrderDiscountValue(0);
                                }}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-primary-500"
                            >
                                <option value="none">{t('No discount')}</option>
                                <option value="fixed">{t('Fixed amount')}</option>
                                <option value="percentage">{t('Percentage')}</option>
                            </select>
                            {orderDiscountType !== 'none' && (
                                <div className="relative w-24">
                                    <input
                                        aria-label={t('Discount value')}
                                        type="number"
                                        min="0"
                                        max={orderDiscountType === 'percentage' ? '100' : undefined}
                                        step="0.01"
                                        value={orderDiscountValue}
                                        onChange={(event) => setOrderDiscountValue(
                                            Math.min(
                                                orderDiscountType === 'percentage' ? 100 : Number.MAX_SAFE_INTEGER,
                                                Math.max(0, Number(event.target.value) || 0),
                                            ),
                                        )}
                                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 pr-7 text-right text-xs text-slate-700 outline-none focus:border-primary-500"
                                    />
                                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                                        {orderDiscountType === 'percentage' ? '%' : 'RS'}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                    {discountAmount > 0 && (
                        <div className="flex justify-between text-xs text-emerald-700">
                            <span>{t('Order discount applied')}</span>
                            <span>- RS {discountAmount.toFixed(2)}</span>
                        </div>
                    )}
                    <div className="flex justify-between text-xs font-semibold text-slate-700">
                        <span>{t('Total to pay')}</span>
                        <span>RS {total.toFixed(2)}</span>
                    </div>
                    {selectedCustomer && (
                        <div className="flex justify-between text-xs font-bold text-red-500 italic">
                            <span>{t('Previous customer balance (not included)')}</span>
                            <span>RS {previousBalance.toFixed(2)}</span>
                        </div>
                    )}
                    <div className="flex justify-between text-lg font-black text-slate-900 pt-1.5 border-t border-slate-900">
                        <span>{t('GRAND TOTAL')}</span>
                        <span>RS {finalTotal.toFixed(2)}</span>
                    </div>
                </div>

                <button
                    onClick={() => setIsCheckoutOpen(true)}
                    disabled={cart.length === 0}
                    className="w-full py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-bold text-base shadow-lg shadow-primary-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                    Checkout RS {finalTotal.toFixed(2)}
                </button>
            </div>

            

            <CheckoutModal
                isOpen={isCheckoutOpen}
                onClose={() => setIsCheckoutOpen(false)}
                orderTotal={total}
                previousBalance={previousBalance}
                subtotal={subtotal}
                itemDiscount={itemDiscount}
                discountType={discountType}
                discountValue={discountValue}
                discountAmount={discountAmount}
                cart={cart}
                onComplete={async (data) => {
                    setIsCheckoutOpen(false);
                    setLastOrderData(data.receiptData);
                    setIsReceiptOpen(true);
                    await fetchCustomers(); // Refresh balances in the list
                    clearCart();
                }}
            />

            <ReceiptPreviewModal
                isOpen={isReceiptOpen}
                onClose={() => {
                    setIsReceiptOpen(false);
                    onReceiptClose?.();
                }}
                orderData={lastOrderData}
            />
        </div>
    );
};

export default CartPanel;
