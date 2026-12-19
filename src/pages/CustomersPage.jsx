import React, { useState, useEffect, useMemo } from 'react';
import { Search, Plus, Filter, Mail, Phone, MoreHorizontal, ShoppingBag, Star, Calendar, MapPin, Grid, List, Trash2, CheckCircle2, XCircle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductContext';
import { API } from '../services/appService';
import { getCustomerOrderMetrics } from '../utils/customerMetrics';



const sendCustomerMessage = async (user, customerName, customerEmail, customerLoan, onNotify) => {
    
    if (!user) {
        console.error("User not authenticated. Cannot send message.");
        onNotify?.('error', 'User not authenticated. Cannot send message.');
        return;
    }

    if (!customerEmail) {
        onNotify?.('error', 'This customer does not have an email address.');
        return;
    }

    try {
        const response = await API.sendCustomerMessage(
            user.email,        // senderEmail
            customerEmail,     // receiverEmail
            customerName,      // customerName
            customerLoan,      // customerLoan
            user.shop_name ,    // shopName
            user.phone_number  ,// senderPhone
            user.email
        );

        const isSuccess =
            response?.success === true ||
            response?.status === true ||
            response?.status === 'success' ||
            typeof response === 'string';

        if (isSuccess) {
            const message = response?.message || `Message sent to ${customerName} successfully!`;
            if (onNotify) {
                onNotify('success', message);
            } else {
                alert(message);
            }
        } else {
            const message = response?.message || `Failed to send message to ${customerName}.`;
            if (onNotify) {
                onNotify('error', message);
            } else {
                alert(message);
            }
        }

        return response;
    } catch (error) {
        console.error("Error sending customer message:", error);
        onNotify?.('error', error?.message || `Failed to send message to ${customerName}.`);
        return { success: false, message: error?.message };
    }
};

const CustomerCard = ({ customer, onViewProfile, onDelete, canDelete, user, onNotify }) => {
    const [isSending, setIsSending] = useState(false);
    const hasLoan = customer?.loan > 0;

    const handleSendMessageClick = async () => {
        if (isSending) return;

        setIsSending(true);
        try {
            await sendCustomerMessage(user, customer.name, customer.email, customer.loan, onNotify);
        } finally {
            setIsSending(false);
        }
    };

    return (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-all group relative">
        <div className="absolute top-4 right-4 flex gap-2">
            {canDelete && (
                <button
                    onClick={() => onDelete(customer.id)}
                    disabled={hasLoan}
                    title={hasLoan ? `Outstanding loan: RS ${customer.loan.toFixed(2)}` : 'Delete customer'}
                    className={`p-1.5 rounded-lg transition-all ${
                        hasLoan
                            ? 'text-slate-200 cursor-not-allowed'
                            : 'text-slate-300 hover:text-red-500 hover:bg-red-50'
                    }`}
                >
                    <Trash2 className="w-4 h-4" />
                </button>
            )}
            <button className="text-slate-300 hover:text-slate-600">
                <MoreHorizontal className="w-5 h-5" />
            </button>
        </div>

        <div className="flex flex-col items-center text-center">
            {/* ... rest of the card ... */}
            <div className="relative">
                <div className="w-20 h-20 rounded-full p-1 bg-white border border-slate-100 shadow-sm mb-3">
                    <img src={customer.avatar} alt={customer.name} className="w-full h-full rounded-full object-cover" />
                </div>
                {customer.status === 'VIP' && (
                    <div className="absolute -right-1 -bottom-1 bg-amber-100 text-amber-600 p-1.5 rounded-full border-2 border-white" title="VIP Customer">
                        <Star className="w-4 h-4 fill-current" />
                    </div>
                )}
            </div>

            <h3 className="font-bold text-slate-800 text-lg mb-1">{customer.name}</h3>
            <p className="text-sm text-slate-500 mb-4">{customer.email}</p>

            <div className="grid grid-cols-2 gap-3 w-full mb-4">
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                    <p className="text-xs text-slate-400 mb-1">Spent</p>
                    <p className="text-xs font-medium text-slate-500">RS</p>
                    <p className="break-all text-base font-bold text-primary-600" title={`RS ${customer.spent.toFixed(2)}`}>
                        {customer.spent.toFixed(2)}
                    </p>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-100">
                    <p className="text-xs text-slate-400 mb-1">Loan balance</p>
                    <p className="text-xs font-medium text-slate-500">RS</p>
                    <p className={`break-all text-base font-bold ${customer.loan > 0 ? 'text-red-600' : 'text-slate-700'}`} title={`RS ${customer.loan.toFixed(2)}`}>
                        {customer.loan.toFixed(2)}
                    </p>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                    <p className="text-xs text-slate-500">Orders</p>
                    <p className="font-semibold text-slate-700">{customer.orders}</p>
                </div>
            </div>

            <div className="flex gap-2 w-full">
                <button 
                className="flex-1 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 active:bg-slate-100 active:scale-[0.98] text-sm font-medium transition-all duration-150 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={handleSendMessageClick}
                disabled={isSending || !customer.email}
                title={customer.email ? 'Send an email' : 'Add an email address to this customer first'}>
                 <Mail className={`w-4 h-4 ${isSending ? 'animate-pulse' : ''}`} /> {isSending ? 'Sending...' : 'Email'}
                </button>
                <button
                    onClick={() => onViewProfile(customer.id)}
                    className="flex-1 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium transition-colors"
                >
                    View Profile
                </button>

            </div>
        </div>
    </div>
);
};

export default function CustomersPage({ onAddCustomer, onViewProfile }) {
    const { user } = useAuth();
    const { candidateAllData } = useProducts();
    const canDelete = user?.role !== 'admin';
    const [viewMode, setViewMode] = useState('grid');
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('All Customers');
    const [purchaseFilter, setPurchaseFilter] = useState('all');
    const [loanFilter, setLoanFilter] = useState('all');
    const [sortBy, setSortBy] = useState('name');
    const [notification, setNotification] = useState(null);
    const [deleteConfirm, setDeleteConfirm] = useState({ show: false, customerId: null, customerName: null });
    const [isDeleting, setIsDeleting] = useState(false);

    const showNotification = (type, message) => {
        setNotification({ type, message });
    };

    useEffect(() => {
        if (!notification) return undefined;

        const timer = setTimeout(() => {
            setNotification(null);
        }, 3500);

        return () => clearTimeout(timer);
    }, [notification]);

    useEffect(() => {
        const fetchCustomers = async () => {
            setLoading(true);
            setError('');
            try {
                const data = await API.getCustomers(user?.candidate_id);
                if (data.success && Array.isArray(data.data)) {
                    const mappedData = data.data.map(c => ({
                        id: c.customer_id,
                        name: `${c.first_name} ${c.last_name || ''}`,
                        email: c.email,
                        phone: c.phone_number,
                        orders: 0,
                        spent: 0,
                        loan: Number(c.loan_balance) || 0,
                        status: c.status_id === 1 ? 'Active' : 'Inactive',
                        avatar: `https://ui-avatars.com/api/?name=${c.first_name}+${c.last_name}&background=random`
                    }));
                    setCustomers(mappedData);
                } else {
                    throw new Error(data.message || 'Unable to load customers.');
                }

            } catch (err) {
                console.error("Failed to fetch customers", err);
                setError(err.message || 'Unable to load customers. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchCustomers();
    }, [user?.candidate_id]);

    const customersWithMetrics = useMemo(() => customers.map((customer) => {
        const metrics = getCustomerOrderMetrics(candidateAllData?.orders, customer.id);
        return {
            ...customer,
            orders: metrics.orderCount,
            spent: metrics.spent,
            lastOrderAt: metrics.lastOrderAt,
        };
    }), [candidateAllData?.orders, customers]);

    const handleDelete = (id) => {
        if (!canDelete) return;
        const customer = customers.find(c => c.id === id);
        
        // Check if customer has outstanding loans
        if (customer?.loan > 0) {
            showNotification('error', `Cannot delete customer with outstanding loan balance of RS ${customer.loan.toFixed(2)}. Please settle the loan first.`);
            return;
        }
        
        setDeleteConfirm({ show: true, customerId: id, customerName: customer?.name });
    };

    const confirmDelete = async () => {
        if (!deleteConfirm.customerId) return;
        
        setIsDeleting(true);
        try {
            await API.deleteCustomer(deleteConfirm.customerId);
            
            setCustomers(prev => prev.filter(c => c.id !== deleteConfirm.customerId));
            showNotification('success', `Customer "${deleteConfirm.customerName}" deleted successfully!`);
            setDeleteConfirm({ show: false, customerId: null, customerName: null });
        } catch (error) {
            const errorMsg = error?.response?.data?.message || error?.message || 'Failed to delete customer';
            showNotification('error', errorMsg);
        } finally {
            setIsDeleting(false);
        }
    };

    const cancelDelete = () => {
        setDeleteConfirm({ show: false, customerId: null, customerName: null });
    };

    const filteredCustomers = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLowerCase();
        const filtered = customersWithMetrics.filter((customer) =>
            (statusFilter === 'All Customers' || customer.status === statusFilter) &&
            (purchaseFilter === 'all' ||
                (purchaseFilter === 'purchased' ? customer.orders > 0 : customer.orders === 0)) &&
            (loanFilter === 'all' ||
                (loanFilter === 'outstanding' ? customer.loan > 0 : customer.loan <= 0)) &&
            [customer.name, customer.email, customer.phone]
                .some((value) => (value || '').toLowerCase().includes(normalizedSearch))
        );

        return filtered.sort((left, right) => {
            if (sortBy === 'spent') return right.spent - left.spent;
            if (sortBy === 'orders') return right.orders - left.orders;
            if (sortBy === 'loan') return right.loan - left.loan;
            if (sortBy === 'recent') {
                return new Date(right.lastOrderAt || 0).getTime() - new Date(left.lastOrderAt || 0).getTime();
            }
            return left.name.localeCompare(right.name);
        });
    }, [customersWithMetrics, loanFilter, purchaseFilter, searchTerm, sortBy, statusFilter]);

    const filteredTotals = useMemo(() => filteredCustomers.reduce((totals, customer) => ({
        spent: totals.spent + customer.spent,
        loan: totals.loan + (Number(customer.loan) || 0),
    }), { spent: 0, loan: 0 }), [filteredCustomers]);

    return (
        <div className="p-2 max-w-[1200px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Delete Confirmation Modal */}
            {deleteConfirm.show && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-w-sm w-[calc(100%-2rem)] animate-in scale-95 fade-in duration-300">
                        <div className="flex items-start gap-4">
                            <div className="flex-shrink-0 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                                <Trash2 className="w-6 h-6 text-red-600" />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-lg font-bold text-slate-800 mb-2">Delete Customer?</h3>
                                <p className="text-slate-600 text-sm mb-4">
                                    Are you sure you want to delete <strong>{deleteConfirm.customerName}</strong>? This action cannot be undone.
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3 justify-end mt-6">
                            <button
                                onClick={cancelDelete}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 font-medium text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                            >
                                {isDeleting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 className="w-4 h-4" />
                                        Delete
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {notification && (
                <div className="fixed top-4 right-4 z-50 w-[calc(100%-2rem)] max-w-sm animate-in slide-in-from-top-2 fade-in duration-300">
                    <div className={`rounded-xl border px-4 py-3 shadow-xl backdrop-blur-sm flex items-start gap-3 ${notification.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
                        {notification.type === 'success' ? (
                            <CheckCircle2 className="w-5 h-5 mt-0.5 text-emerald-600" />
                        ) : (
                            <XCircle className="w-5 h-5 mt-0.5 text-red-600" />
                        )}

                        <div className="flex-1">
                            <p className="text-sm font-semibold">{notification.type === 'success' ? 'Success' : 'Error'}</p>
                            <p className="text-sm opacity-90">{notification.message}</p>
                        </div>

                        <button
                            onClick={() => setNotification(null)}
                            className="p-1 rounded-md hover:bg-black/5 transition-colors"
                            aria-label="Dismiss notification"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Customers</h1>
                    <p className="text-slate-500 text-sm mt-1">Manage customer relationships and loyalty.</p>
                </div>
                <div className="flex gap-3">
                    <div className="bg-white border border-slate-200 rounded-lg p-1 flex">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-slate-100 text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            <Grid className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-slate-100 text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            <List className="w-4 h-4" />
                        </button>
                    </div>
                    <button
                        onClick={onAddCustomer}
                        className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 transition-colors shadow-lg shadow-primary-500/25"
                    >
                        <Plus className="w-4 h-4" /> Add Customer
                    </button>

                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Customers shown</p>
                    <p className="mt-1 text-xl font-bold text-slate-800">{filteredCustomers.length}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Purchase value</p>
                    <p className="mt-1 text-xl font-bold text-primary-600">RS {filteredTotals.spent.toFixed(2)}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Outstanding loans</p>
                    <p className="mt-1 text-xl font-bold text-red-600">RS {filteredTotals.loan.toFixed(2)}</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-96">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search customers..."
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                    />
                </div>
                <div className="flex gap-3 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                    {['All Customers', 'Active', 'Inactive'].map(filter => (
                        <button key={filter} onClick={() => setStatusFilter(filter)} className={`px-4 py-2 rounded-xl border text-sm font-medium whitespace-nowrap transition-all ${statusFilter === filter ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 bg-white'}`}>
                            {filter}
                        </button>
                    ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                    <label className="sr-only" htmlFor="customer-purchase-filter">Purchase activity</label>
                    <select id="customer-purchase-filter" value={purchaseFilter} onChange={(event) => setPurchaseFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                        <option value="all">All purchase activity</option>
                        <option value="purchased">Has purchases</option>
                        <option value="none">No purchases</option>
                    </select>
                    <label className="sr-only" htmlFor="customer-loan-filter">Loan status</label>
                    <select id="customer-loan-filter" value={loanFilter} onChange={(event) => setLoanFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                        <option value="all">All loan balances</option>
                        <option value="outstanding">Has outstanding loan</option>
                        <option value="cleared">No outstanding loan</option>
                    </select>
                    <label className="sr-only" htmlFor="customer-sort">Sort customers</label>
                    <select id="customer-sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                        <option value="name">Sort: Name</option>
                        <option value="spent">Sort: Purchase value</option>
                        <option value="orders">Sort: Order count</option>
                        <option value="loan">Sort: Loan balance</option>
                        <option value="recent">Sort: Recent purchase</option>
                    </select>
                </div>
            </div>

            {error && (
                <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex justify-center p-12">
                    <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
            ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredCustomers.map(customer => (
                        <CustomerCard key={customer.id} customer={customer} onViewProfile={onViewProfile} onDelete={handleDelete} canDelete={canDelete} user={user} onNotify={showNotification} />
                    ))}
                    {filteredCustomers.length === 0 && (
                        <div className="col-span-full text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                            <p className="text-slate-500 font-medium">No customers found.</p>
                        </div>
                    )}
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 border-b border-slate-100 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                                <th className="py-4 px-6">Customer</th>
                                <th className="py-4 px-6">Contact</th>
                                <th className="py-4 px-6">Orders</th>
                                <th className="py-4 px-6">Spent</th>
                                <th className="py-4 px-6">Loan Balance</th>
                                <th className="py-4 px-6">Status</th>
                                <th className="py-4 px-6 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {filteredCustomers.map(customer => (
                                <tr key={customer.id} className="hover:bg-slate-50/80 transition-colors">
                                    <td className="py-4 px-6">
                                        <div className="flex items-center gap-3">
                                            <img src={customer.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                                            <span className="font-medium text-slate-800">{customer.name}</span>
                                        </div>
                                    </td>
                                    <td className="py-4 px-6 text-sm text-slate-500">
                                        <div className="flex flex-col">
                                            <span>{customer.email || 'N/A'}</span>
                                            <span className="text-xs opacity-70">{customer.phone}</span>
                                        </div>
                                    </td>
                                    <td className="py-4 px-6 text-sm font-medium text-slate-700">{customer.orders}</td>
                                    <td className="py-4 px-6 text-sm font-semibold text-primary-600">RS {customer.spent.toFixed(2)}</td>
                                    <td className="py-4 px-6 text-sm font-bold text-red-600">RS {parseFloat(customer.loan || 0).toFixed(2)}</td>
                                    <td className="py-4 px-6">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${customer.status === 'Active' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-slate-50 text-slate-600 border-slate-100'}`}>
                                            {customer.status}
                                        </span>
                                    </td>
                                    <td className="py-4 px-6 text-right">
                                        <div className="flex justify-end gap-3">
                                            <button
                                                onClick={() => onViewProfile(customer.id)}
                                                className="text-primary-600 hover:text-primary-700 font-bold text-sm"
                                            >
                                                View
                                            </button>
                                            {canDelete && (
                                                <button
                                                    onClick={() => handleDelete(customer.id)}
                                                    disabled={customer.loan > 0}
                                                    title={customer.loan > 0 ? `Outstanding loan: RS ${customer.loan.toFixed(2)}` : 'Delete customer'}
                                                    className={`transition-colors ${
                                                        customer.loan > 0
                                                            ? 'text-slate-200 cursor-not-allowed'
                                                            : 'text-slate-300 hover:text-red-500'
                                                    }`}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {/* ... rest of the table ... */}
                    {filteredCustomers.length === 0 && (
                        <div className="text-center py-20">
                            <p className="text-slate-500 font-medium">No customers found.</p>
                        </div>
                    )}
                </div>
            )}

        </div>
    );
}
