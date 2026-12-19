import React, { useState, useEffect, useMemo } from 'react';
import {
    User, Mail, Phone, MapPin,
    Shield, ArrowLeft, Calendar,
    CreditCard, ShoppingBag, History,
    Edit, Trash2, Wallet, AlertCircle, X
} from 'lucide-react';
import clsx from 'clsx';
import { API } from '../services/appService';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductContext';
import { getCustomerOrderMetrics } from '../utils/customerMetrics';


export default function CustomerProfilePage({ customerId, onBack }) {
    const { user } = useAuth();
    const { candidateAllData } = useProducts();
    const candidateId = user?.candidate_id;
    const [customer, setCustomer] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [loanPayments, setLoanPayments] = useState([]);
    const [paymentHistoryError, setPaymentHistoryError] = useState('');
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [paymentReference, setPaymentReference] = useState('');
    const [paymentNote, setPaymentNote] = useState('');
    const [paymentError, setPaymentError] = useState('');
    const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

    const orderMetrics = useMemo(
        () => getCustomerOrderMetrics(candidateAllData?.orders, customer?.customer_id),
        [candidateAllData?.orders, customer?.customer_id],
    );

    useEffect(() => {
        let isCurrent = true;
        const fetchCustomer = async () => {
            try {
                const data = await API.getCustomerById(customerId);
                if (isCurrent && data.success) {
                    setCustomer(data.data);
                } else if (isCurrent) {
                    setError(data.message);
                }

            } catch {
                if (isCurrent) setError("Failed to connect to the server.");
            } finally {
                if (isCurrent) setLoading(false);
            }
        };

        if (customerId) fetchCustomer();
        return () => {
            isCurrent = false;
        };
    }, [customerId]);

    useEffect(() => {
        let isCurrent = true;
        if (!customerId || !candidateId) return undefined;

        API.getCustomerLoanPayments(customerId, candidateId)
            .then((response) => {
                if (isCurrent && response?.success && Array.isArray(response.data)) {
                    setLoanPayments(response.data);
                    setPaymentHistoryError('');
                }
            })
            .catch((requestError) => {
                if (isCurrent) {
                    setPaymentHistoryError(
                        requestError?.message || 'Unable to load loan payment history.',
                    );
                }
            });

        return () => {
            isCurrent = false;
        };
    }, [candidateId, customerId]);

    const openPaymentModal = () => {
        setPaymentAmount(Number(customer?.loan_balance || 0).toFixed(2));
        setPaymentMethod('cash');
        setPaymentReference('');
        setPaymentNote('');
        setPaymentError('');
        setShowPaymentModal(true);
    };

    const submitLoanPayment = async (event) => {
        event.preventDefault();
        const amount = Number(paymentAmount);
        if (!candidateId || !Number.isFinite(amount) || amount <= 0) {
            setPaymentError('Enter a valid payment amount.');
            return;
        }

        setIsSubmittingPayment(true);
        setPaymentError('');
        try {
            const response = await API.payCustomerLoan(customer.customer_id, {
                candidate_id: candidateId,
                amount,
                payment_method: paymentMethod,
                reference_no: paymentReference.trim(),
                note: paymentNote.trim(),
            });
            if (!response?.success) {
                throw new Error(response?.message || 'Unable to record the loan payment.');
            }

            setCustomer((current) => ({
                ...current,
                loan_balance: response.data.remaining_balance,
            }));
            setLoanPayments((current) => [response.data.payment, ...current]);
            setShowPaymentModal(false);
        } catch (requestError) {
            setPaymentError(
                requestError?.message || 'Unable to record the loan payment. Please try again.',
            );
        } finally {
            setIsSubmittingPayment(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p>Loading customer profile...</p>
            </div>
        );
    }

    if (error || !customer) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 p-6">
                <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
                <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Error Loading Profile</h2>
                <p className="text-center mb-6">{error || "Customer not found."}</p>
                <button
                    onClick={onBack}
                    className="px-6 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-bold transition-all"
                >
                    Go Back
                </button>
            </div>
        );
    }

    return (
        <div className="p-4 md:p-6 max-w-6xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-24">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                    >
                        <ArrowLeft className="w-5 h-5 text-slate-500" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Customer Profile</h1>
                        <p className="text-sm text-slate-500">Viewing details for {customer.first_name} {customer.last_name}</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all">
                        <Edit className="w-4 h-4" /> Edit Profile
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-xl text-sm font-medium hover:bg-red-100 transition-all">
                        <Trash2 className="w-4 h-4" /> Delete
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: Basic Info & Stats */}
                <div className="lg:col-span-1 space-y-6">
                    {/* Profile Card */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm text-center">
                        <div className="w-24 h-24 bg-primary-50 dark:bg-primary-900/20 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white dark:border-slate-800 shadow-xl">
                            <span className="text-3xl font-black text-primary-600 uppercase">
                                {customer.first_name?.[0] || ''}{customer.last_name ? customer.last_name[0] : ''}
                            </span>
                        </div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{customer.first_name} {customer.last_name}</h2>
                        <p className="text-sm text-slate-500 mb-6">{customer.email || "No email provided"}</p>

                        <div className={clsx(
                            "inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-6",
                            customer.status_id === 1 ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"
                        )}>
                            {customer.status_id === 1 ? "Active Member" : "Inactive"}
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-6 border-t border-slate-100 dark:border-slate-800">
                            <div className="text-center">
                                <p className="text-xs text-slate-400 mb-1">Total Orders</p>
                                <p className="font-bold text-slate-800 dark:text-white">{orderMetrics.orderCount}</p>
                            </div>
                            <div className="text-center">
                                <p className="text-xs text-slate-400 mb-1">Purchased</p>
                                <p className="font-bold text-primary-600">RS {orderMetrics.spent.toFixed(2)}</p>
                            </div>
                            <div className="text-center">
                                <p className="text-xs text-slate-400 mb-1">Outstanding</p>
                                <p className="font-bold text-red-600">RS {Number(customer.loan_balance || 0).toFixed(2)}</p>
                            </div>
                        </div>
                    </div>

                    {/* Loan Balance Card */}
                    <div className="bg-gradient-to-br from-primary-600 to-primary-700 rounded-3xl p-6 text-white shadow-xl shadow-primary-500/20 relative overflow-hidden">
                        <Wallet className="absolute -right-4 -bottom-4 w-24 h-24 opacity-10 rotate-12" />
                        <div className="relative z-10">
                            <p className="text-primary-100 text-sm font-medium mb-1 uppercase tracking-wider">Loan Balance</p>
                            <h3 className="text-4xl font-black mb-6">
                                RS {parseFloat(customer.loan_balance || 0).toFixed(2)}
                            </h3>
                            <button
                                onClick={openPaymentModal}
                                disabled={Number(customer.loan_balance || 0) <= 0 || !candidateId}
                                className="w-full py-3 bg-white/20 backdrop-blur-md rounded-2xl text-white font-bold text-sm hover:bg-white/30 transition-all disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Make a Payment
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Column: Detailed Tabs */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Info Grid */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-6">Contact & Identity</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="flex gap-4">
                                <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center shrink-0">
                                    <Phone className="w-5 h-5 text-slate-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400 font-semibold uppercase mb-1">Phone Number</p>
                                    <p className="text-sm dark:text-white font-medium">{customer.phone_number || "Not listed"}</p>
                                </div>
                            </div>
                            <div className="flex gap-4">
                                <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center shrink-0">
                                    <Shield className="w-5 h-5 text-slate-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400 font-semibold uppercase mb-1">NIC / ID Number</p>
                                    <p className="text-sm dark:text-white font-medium">{customer.nic}</p>
                                </div>
                            </div>
                            <div className="flex gap-4 md:col-span-2">
                                <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center shrink-0">
                                    <MapPin className="w-5 h-5 text-slate-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400 font-semibold uppercase mb-1">Full Address</p>
                                    <p className="text-sm dark:text-white font-medium">{customer.address || "No address provided"}</p>
                                </div>
                            </div>
                            <div className="flex gap-4">
                                <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center shrink-0">
                                    <Calendar className="w-5 h-5 text-slate-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-slate-400 font-semibold uppercase mb-1">Customer Since</p>
                                    <p className="text-sm dark:text-white font-medium">
                                        {customer.create_at || customer.created_at
                                            ? new Date(customer.create_at || customer.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                                            : 'Not available'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Recent Transactions */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <History className="w-5 h-5 text-primary-600" />
                                <h3 className="font-bold text-slate-900 dark:text-white">Recent Transactions</h3>
                            </div>
                            <span className="text-xs text-slate-500">{orderMetrics.orderCount} orders</span>
                        </div>
                        <div className="divide-y divide-slate-50 dark:divide-slate-800">
                            {orderMetrics.orders.slice(0, 8).map((entry) => {
                                const order = entry.order_process;
                                const orderDate = order.created_at
                                    ? new Date(order.created_at).toLocaleString()
                                    : 'Date unavailable';
                                return (
                                <div key={order.order_process_id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center">
                                            <ShoppingBag className="w-4 h-4 text-slate-400" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-slate-800 dark:text-white">Order #{order.order_process_id}</p>
                                            <p className="text-xs text-slate-500">{orderDate} · {entry.items?.length || 0} items</p>
                                        </div>
                                    </div>
                                    <p className="font-bold text-slate-800 dark:text-white">RS {Number(order.total_amount || 0).toFixed(2)}</p>
                                </div>
                                );
                            })}
                            {orderMetrics.orders.length === 0 && (
                                <div className="p-8 text-center text-sm text-slate-500">No sales are linked to this customer yet.</div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <CreditCard className="w-5 h-5 text-primary-600" />
                                <h3 className="font-bold text-slate-900 dark:text-white">Loan Payment History</h3>
                            </div>
                        </div>
                        {paymentHistoryError ? (
                            <p role="alert" className="p-5 text-sm text-red-600">{paymentHistoryError}</p>
                        ) : loanPayments.length ? (
                            <div className="divide-y divide-slate-50 dark:divide-slate-800">
                                {loanPayments.slice(0, 8).map((payment) => (
                                    <div key={payment.loan_payment_id} className="p-4 flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-bold text-slate-800 dark:text-white">
                                                {(payment.payment_method || 'cash').replace('_', ' ')}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {payment.created_at ? new Date(payment.created_at).toLocaleString() : 'Date unavailable'}
                                                {payment.reference_no ? ` · Ref: ${payment.reference_no}` : ''}
                                            </p>
                                        </div>
                                        <p className="font-bold text-emerald-600">RS {Number(payment.amount || 0).toFixed(2)}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="p-5 text-sm text-slate-500">No loan repayments have been recorded.</p>
                        )}
                    </div>
                </div>
            </div>

            {showPaymentModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <form onSubmit={submitLoanPayment} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900">
                        <div className="mb-5 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Record loan payment</h2>
                                <p className="mt-1 text-sm text-slate-500">Outstanding: RS {Number(customer.loan_balance || 0).toFixed(2)}</p>
                            </div>
                            <button type="button" onClick={() => setShowPaymentModal(false)} aria-label="Close payment form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                                Amount received
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    value={paymentAmount}
                                    onChange={(event) => setPaymentAmount(event.target.value)}
                                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    required
                                />
                            </label>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                                Payment method
                                <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                                    <option value="cash">Cash</option>
                                    <option value="card">Card</option>
                                    <option value="bank_transfer">Bank transfer</option>
                                </select>
                            </label>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                                Reference (optional)
                                <input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} maxLength={128} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                            </label>
                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                                Note (optional)
                                <textarea value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                            </label>
                        </div>
                        {paymentError && <p role="alert" className="mt-4 text-sm text-red-600">{paymentError}</p>}
                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={() => setShowPaymentModal(false)} disabled={isSubmittingPayment} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">
                                Cancel
                            </button>
                            <button type="submit" disabled={isSubmittingPayment} className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60">
                                {isSubmittingPayment ? 'Saving...' : 'Save payment'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
