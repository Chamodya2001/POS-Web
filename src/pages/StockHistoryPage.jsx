import React, { useState, useEffect, useCallback } from 'react';
import {
    History, ArrowLeft, Search,
    Download, TrendingUp, TrendingDown,
    Calendar, User, Package, Building2,
    CheckCircle2, AlertCircle, RefreshCw
} from 'lucide-react';
import clsx from 'clsx';

import { API } from '../services/appService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function StockHistoryPage({ onBack, productId = null }) {
    const { user } = useAuth();
    const { t } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [movementType, setMovementType] = useState('all');
    const [dateFrom, setDateFrom] = useState('');
    const [history, setHistory] = useState([]);

    const fetchHistory = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await API.getStocks(user?.candidate_id);
            if (!data.success) throw new Error(data.message || 'Failed to load stock history.');
            setHistory(data.data.map(s => ({
                id: `TX-${s.stock_id}`,
                productId: s.item_id,
                item_name: s.item_name || 'Unknown Item',
                type: s.movement_type === 'in' ? 'Addition' : s.movement_type === 'sale' ? 'Sale' : 'Removal',
                quantity: s.quantity_change || 0,
                unit_price: s.unit_price || 0,
                total: Math.abs(s.quantity_change || 0) * (s.unit_price || 0),
                supplier: s.supplier_name || s.suplier_name || '-',
                user: s.casior_id ? `Staff ${s.casior_id}` : 'System',
                date: s.created_at,
                status: 'Completed',
            })));
        } catch (err) {
            console.error('Failed to fetch stock history', err);
            setError(err.message || 'Failed to load stock history.');
        } finally {
            setLoading(false);
        }
    }, [user?.candidate_id]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);


    const filteredHistory = history.filter((item) => {
        const matchesProduct = !productId || String(item.productId) === String(productId);
        const matchesType = movementType === 'all' || item.type === movementType;
        const matchesDate = !dateFrom || (item.date || '').slice(0, 10) >= dateFrom;
        const query = searchTerm.toLowerCase();
        const matchesSearch = [item.item_name, item.id, item.supplier]
            .some(value => (value || '').toLowerCase().includes(query));
        return matchesProduct && matchesType && matchesDate && matchesSearch;
    });

    const exportHistory = () => {
        const rows = [
            ['Transaction', 'Date', 'Item', 'Type', 'Quantity', 'Unit Price', 'Total', 'Supplier'],
            ...filteredHistory.map(item => [
                item.id,
                item.date || '',
                item.item_name,
                item.type,
                item.quantity,
                item.unit_price,
                item.total,
                item.supplier,
            ]),
        ];
        const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'stock-history.csv';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
    };

    if (loading) {
        return <div className="p-8 text-center text-slate-500">Loading stock history...</div>;
    }

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-3 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all"
                    >
                        <ArrowLeft className="w-5 h-5 text-slate-500" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
                            <History className="w-7 h-7 text-primary-600" /> {t('Stock Transaction History')}
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Detailed log of all inventory movements and adjustments.</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button onClick={exportHistory} disabled={filteredHistory.length === 0} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-sm disabled:opacity-50">
                        <Download className="w-4 h-4" /> {t('Export CSV')}
                    </button>
                    <button onClick={fetchHistory} disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-xl text-sm font-bold hover:bg-primary-700 transition-all shadow-lg shadow-primary-500/25 disabled:opacity-60">
                        <RefreshCw className="w-4 h-4" /> {t('Refresh')}
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm mb-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search by ID, Product or Supplier..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:outline-none focus:ring-4 focus:ring-primary-500/10 transition-all dark:text-white"
                        />
                    </div>
                    <div className="flex gap-4">
                        <select value={movementType} onChange={(event) => setMovementType(event.target.value)} className="flex-1 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm px-4 py-3 outline-none focus:ring-4 focus:ring-primary-500/10 dark:text-white">
                            <option value="all">{t('All Transaction Types')}</option>
                            <option value="Addition">{t('Addition')}</option>
                            <option value="Sale">{t('Sale')}</option>
                            <option value="Removal">{t('Removal')}</option>
                        </select>
                    </div>
                    <label className="flex items-center gap-3 px-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl">
                        <Calendar className="w-4 h-4 text-slate-400 mr-3" />
                        <span className="text-sm text-slate-500 dark:text-slate-400">{t('From')}</span>
                        <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 dark:text-slate-300 outline-none" />
                    </label>
                </div>
            </div>

            {/* Transaction List */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                <th className="px-8 py-5">Date & ID</th>
                                <th className="px-8 py-5">Product Details</th>
                                <th className="px-8 py-5">Type</th>
                                <th className="px-8 py-5">Quantity</th>
                                <th className="px-8 py-5">Value (RS)</th>
                                <th className="px-8 py-5">Reference/Supplier</th>
                                <th className="px-8 py-5">Done By</th>
                                <th className="px-8 py-5">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                            {error || filteredHistory.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="p-10 text-center text-sm text-slate-500">
                                        {error || t('No stock transactions found.')}
                                    </td>
                                </tr>
                            ) : filteredHistory.map((item) => (
                                <tr key={item.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-all">
                                    <td className="px-8 py-5">
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-slate-800 dark:text-white">{new Date(item.date).toLocaleDateString()}</span>
                                            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-tighter mt-1">{item.id}</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-900/10 text-primary-600 flex items-center justify-center">
                                                <Package className="w-4 h-4" />
                                            </div>
                                            <span className="font-bold text-slate-700 dark:text-slate-200">{item.item_name}</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <span className={clsx(
                                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase",
                                            item.type === 'Addition' ? "bg-green-50 text-green-700 border border-green-100" :
                                                item.type === 'Sale' ? "bg-blue-50 text-blue-700 border border-blue-100" :
                                                    "bg-amber-50 text-amber-700 border border-amber-100"
                                        )}>
                                            {item.type === 'Addition' ? <TrendingUp className="w-3 h-3" /> :
                                                item.type === 'Sale' ? <TrendingDown className="w-3 h-3" /> :
                                                    <Package className="w-3 h-3" />}
                                            {item.type}
                                        </span>
                                    </td>
                                    <td className="px-8 py-5 font-mono text-sm">
                                        <span className={clsx(
                                            "font-bold",
                                            item.quantity > 0 ? "text-green-600" : "text-red-600"
                                        )}>
                                            {item.quantity > 0 ? '+' : ''}{item.quantity}
                                        </span>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="flex flex-col">
                                            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{(item.total).toLocaleString()}</span>
                                            <span className="text-[10px] text-slate-400">RS {item.unit_price}/unit</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="flex items-center gap-2">
                                            <Building2 className="w-3 h-3 text-slate-400" />
                                            <span className="text-sm text-slate-600 dark:text-slate-400 truncate max-w-[120px]">
                                                {item.supplier}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="flex items-center gap-2">
                                            <User className="w-3 h-3 text-slate-400" />
                                            <span className="text-sm text-slate-600 dark:text-slate-400">{item.user}</span>
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <span className={clsx(
                                            "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold",
                                            item.status === 'Completed' ? "text-green-600 bg-green-50/50" : "text-red-600 bg-red-50/50"
                                        )}>
                                            {item.status === 'Completed' ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                                            {item.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filteredHistory.length === 0 && (
                    <div className="p-20 text-center text-slate-400">
                        <History className="w-12 h-12 mx-auto mb-4 opacity-10" />
                        <p>No transaction history found for the selected filters.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
