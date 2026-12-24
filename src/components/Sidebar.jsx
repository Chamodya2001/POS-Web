import React, { useMemo, useState } from 'react';
import {
    LayoutDashboard, Store, ShoppingBag, Users,
    Settings, LogOut, Package, UserCheck, UserPlus, BarChart3, Building2, TrendingUp, Tag, ChevronDown
} from 'lucide-react';
import clsx from 'clsx';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useProducts } from '../context/ProductContext';

const localDateValue = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const employeeItems = [
    { id: 'employees', icon: Users, label: 'Employee Details' },
    { id: 'employee-report', icon: BarChart3, label: 'Employee Report' },
];

const Sidebar = ({ activeTab, onTabChange }) => {
    const { logout, user } = useAuth();
    const { t } = useLanguage();
    const { candidateAllData } = useProducts();
    const todayOrderCount = useMemo(() => {
        const today = localDateValue(new Date());
        return (candidateAllData?.orders || []).filter((entry) => {
            const createdAt = new Date(entry?.order_process?.created_at || '');
            return !Number.isNaN(createdAt.getTime()) && localDateValue(createdAt) === today;
        }).length;
    }, [candidateAllData?.orders]);
    const isEmployeeActive = employeeItems.some(item => item.id === activeTab);
    const [employeeExpansion, setEmployeeExpansion] = useState(() => ({
        activeTab,
        isOpen: isEmployeeActive,
    }));
    const isEmployeeOpen = employeeExpansion.activeTab === activeTab
        ? employeeExpansion.isOpen
        : isEmployeeActive;

    const menuItems = [
        { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { id: 'pos', icon: Store, label: 'POS System' },
        { id: 'orders', icon: ShoppingBag, label: 'Orders' },
        { id: 'products', icon: Package, label: 'Products' },
        { id: 'categories', icon: Tag, label: 'Categories' }, 
        { id: 'customers', icon: Users, label: 'Customers' },
        // { id: 'add-customer', icon: UserPlus, label: 'Add Customer' },
        { id: 'suppliers', icon: Building2, label: 'Suppliers' },
        { id: 'stock', icon: TrendingUp, label: 'Stock Manage' },
        // { id: 'add-supplier', icon: UserPlus, label: 'Add Supplier' },
        { id: 'employee-group', icon: Users, label: 'Employee', children: employeeItems },
        { id: 'settings', icon: Settings, label: 'Settings' },
    ].filter(item => {
        if (user?.role === 'admin') {
            return !['orders', 'employee-report', 'employees', 'employee-group'].includes(item.id);
        }
        return true;
    });

    return (
        <>
        <div className="hidden md:flex h-screen w-64 bg-white dark:bg-slate-900 border-r border-slate-100 dark:border-slate-800 flex-col transition-all duration-300 z-50 fixed left-0 top-0 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
            {/* Sidebar Header */}
            <div className="h-16 flex items-center justify-center md:justify-start md:px-6 border-b border-slate-100 dark:border-slate-800 shrink-0">
                <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center shadow-lg shadow-primary-500/30">
                    <Store className="w-5 h-5 text-white" />
                </div>
                <span className="hidden md:block ml-3 font-bold text-lg text-slate-800 dark:text-white tracking-tight">KcdPOS</span>
            </div>

            {/* Scrollable Navigation Area */}
            <nav className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-2 mt-2 custom-scrollbar">
                {menuItems.map((item) => {
                    const Icon = item.icon;
                    if (item.children) {
                        const isActive = item.children.some(child => child.id === activeTab);

                        return (
                            <div key={item.id}>
                                <button
                                    onClick={() => setEmployeeExpansion({
                                        activeTab,
                                        isOpen: !isEmployeeOpen,
                                    })}
                                    aria-expanded={isEmployeeOpen}
                                    className={clsx(
                                        "w-full flex items-center p-3 rounded-xl transition-all duration-200 group relative overflow-hidden",
                                        isActive
                                            ? "bg-primary-50 dark:bg-primary-900/10 text-primary-600 dark:text-primary-400 shadow-sm"
                                            : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    {isActive && (
                                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary-600 rounded-r-full" />
                                    )}
                                    <Icon className={clsx("w-5 h-5 min-w-[20px]", isActive && "fill-current opacity-20")} />
                                    <span className="hidden md:block ml-3 font-medium text-sm">{t('Employee')}</span>
                                    <ChevronDown className={clsx(
                                        "hidden md:block ml-auto w-4 h-4 transition-transform duration-200",
                                        isEmployeeOpen && "rotate-180"
                                    )} />
                                </button>
                                {isEmployeeOpen && item.children.map(child => {
                                    const ChildIcon = child.icon;
                                    const isChildActive = activeTab === child.id;

                                    return (
                                        <button
                                            key={child.id}
                                            onClick={() => onTabChange(child.id)}
                                            className={clsx(
                                                "w-full flex items-center p-3 pl-5 md:pl-11 mt-1 rounded-xl transition-all duration-200 group relative overflow-hidden",
                                                isChildActive
                                                    ? "bg-primary-50 dark:bg-primary-900/10 text-primary-600 dark:text-primary-400 shadow-sm"
                                                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                                            )}
                                        >
                                            {isChildActive && (
                                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary-600 rounded-r-full" />
                                            )}
                                            <ChildIcon className={clsx("w-5 h-5 min-w-[20px]", isChildActive && "fill-current opacity-20")} />
                                            <span className={clsx("hidden md:block ml-3 font-medium text-sm transition-transform duration-200", isChildActive ? "translate-x-1" : "group-hover:translate-x-1")}>
                                                {t(child.label)}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    }

                    const isActive = activeTab === item.id;

                    return (
                        <button
                            key={item.id}
                            onClick={() => onTabChange(item.id)}
                            className={clsx(
                                "w-full flex items-center p-3 rounded-xl transition-all duration-200 group relative overflow-hidden",
                                isActive
                                    ? "bg-primary-50 dark:bg-primary-900/10 text-primary-600 dark:text-primary-400 shadow-sm"
                                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                            )}
                        >
                            {isActive && (
                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary-600 rounded-r-full" />
                            )}
                            <Icon className={clsx("w-5 h-5 min-w-[20px]", isActive && "fill-current opacity-20")} />
                            <span className={clsx("hidden md:block ml-3 font-medium text-sm transition-transform duration-200", isActive ? "translate-x-1" : "group-hover:translate-x-1")}>
                                {t(item.label)}
                            </span>
                            {item.id === 'orders' && (
                                <span
                                    className="hidden md:flex ml-auto bg-red-500 text-white text-[10px] items-center justify-center min-w-5 h-5 px-1 rounded-full font-bold"
                                    aria-label={`${todayOrderCount} orders today`}
                                    title={`${todayOrderCount} orders today`}
                                >
                                    {todayOrderCount > 99 ? '99+' : todayOrderCount}
                                </span>
                            )}
                        </button>
                    );
                })}
            </nav>

            {/* Sidebar Footer */}
            <div className="p-3 border-t border-slate-100 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
                <button
                    onClick={logout}
                    className="w-full flex items-center p-3 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition-colors group"
                >
                    <LogOut className="w-5 h-5" />
                    <span className="hidden md:block ml-3 font-medium text-sm group-hover:translate-x-1 transition-transform">{t('Logout')}</span>
                </button>
            </div>
        </div>
        <nav aria-label="Mobile navigation" className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-50 flex md:hidden overflow-x-auto border-t border-slate-200 bg-white/95 px-2 pt-2 shadow-[0_-4px_24px_rgba(0,0,0,0.08)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
            {menuItems.flatMap(item => item.children || [item]).map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                    <button
                        key={item.id}
                        onClick={() => onTabChange(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={clsx(
                            "flex min-w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-medium",
                            isActive
                                ? "text-primary-600 dark:text-primary-400"
                                : "text-slate-500 dark:text-slate-400"
                        )}
                    >
                        <Icon className="h-5 w-5" />
                        <span className="max-w-full truncate">{t(item.label)}</span>
                    </button>
                );
            })}
            <button
                onClick={logout}
                className="flex min-w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400"
            >
                <LogOut className="h-5 w-5" />
                <span>{t('Logout')}</span>
            </button>
        </nav>
        </>
    );
};

export default Sidebar;
