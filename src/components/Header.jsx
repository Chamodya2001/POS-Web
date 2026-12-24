import React, { useState, useRef, useEffect } from 'react';
import { Bell, User, Calendar, Sun, Moon, LogOut, Settings, Edit3, ChevronDown, Languages, AlertTriangle, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useProducts } from '../context/ProductContext';
import { getLowStockItems } from '../utils/stockAlerts';

const EMPTY_ARRAY = [];

const Header = ({ onTabChange }) => {
    const { theme, toggleTheme } = useTheme();
    const { user, logout } = useAuth();
    const { language, toggleLanguage, t } = useLanguage();
    const { candidateAllData, loading: inventoryLoading, error: inventoryError } = useProducts();
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const profileRef = useRef(null);
    const notificationRef = useRef(null);
    const inventoryItems = candidateAllData?.items || EMPTY_ARRAY;
    const stockAlerts = getLowStockItems(inventoryItems);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (profileRef.current && !profileRef.current.contains(event.target)) {
                setIsProfileOpen(false);
            }
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setIsNotificationsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <header className="h-16 glass-effect dark:bg-slate-900/80 dark:border-slate-800 flex items-center justify-between px-3 sm:px-4 md:px-8 fixed top-0 right-0 left-0 md:left-64 z-50 transition-all duration-300 backdrop-blur-md">

            <div className="flex items-center gap-1.5 sm:gap-4 md:gap-6 ml-auto">
                <div className="hidden md:flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm font-medium bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-700 transition-colors">
                    <Calendar className="w-4 h-4" />
                    <span>{new Date().toLocaleDateString(language === 'si' ? 'si-LK' : 'en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                    })}</span>
                </div>

                <button
                    onClick={toggleLanguage}
                    aria-label={language === 'si' ? 'Switch to English' : 'සිංහලට මාරු වන්න'}
                    title={language === 'si' ? 'English' : 'සිංහල'}
                    className="flex items-center gap-1.5 p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full transition-colors"
                >
                    <Languages className="w-5 h-5" />
                    <span className="text-xs font-bold">{language === 'si' ? 'සිං' : 'EN'}</span>
                </button>

                <button
                    onClick={toggleTheme}
                    className="p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-full transition-colors"
                >
                    {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>

                <div className="relative" ref={notificationRef}>
                    <button
                        type="button"
                        onClick={() => setIsNotificationsOpen((isOpen) => !isOpen)}
                        aria-label={`${t('Stock alerts')}: ${stockAlerts.length}`}
                        aria-expanded={isNotificationsOpen}
                        aria-haspopup="dialog"
                        className="relative rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                        <Bell className="h-5 w-5" />
                        {stockAlerts.length > 0 && (
                            <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full border-2 border-white bg-red-500 px-1 text-center text-[10px] font-bold leading-4 text-white dark:border-slate-900">
                                {stockAlerts.length > 99 ? '99+' : stockAlerts.length}
                            </span>
                        )}
                    </button>

                    {isNotificationsOpen && (
                        <div
                            role="dialog"
                            aria-label={t('Low stock notifications')}
                            className="fixed right-3 top-20 z-[60] w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 md:absolute md:right-0 md:top-full md:mt-3"
                        >
                            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                                <div>
                                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{t('Stock alerts')}</h2>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {stockAlerts.length} {t('items need attention')}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsNotificationsOpen(false)}
                                    aria-label={t('Close notifications')}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                                {inventoryLoading ? (
                                    <p className="px-4 py-6 text-center text-sm text-slate-500">{t('Loading stock alerts...')}</p>
                                ) : inventoryError ? (
                                    <p className="px-4 py-6 text-center text-sm text-red-600 dark:text-red-400">{t('Could not load stock alerts.')}</p>
                                ) : stockAlerts.length > 0 ? stockAlerts.map((item) => {
                                    const quantity = Number(item.current_quantity || 0);
                                    const threshold = Number(item.low_stock_alert || 0);
                                    const isOutOfStock = quantity <= 0;
                                    return (
                                        <div key={item.item_id} className="flex items-center gap-3 px-4 py-3">
                                            <span className={`rounded-lg p-2 ${isOutOfStock ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300' : 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                                                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{item.item_name}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">{t(isOutOfStock ? 'Out of stock' : 'Low stock')}</p>
                                            </div>
                                            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                                {quantity.toLocaleString()} / {threshold.toLocaleString()}
                                            </span>
                                        </div>
                                    );
                                }) : (
                                    <p className="px-4 py-6 text-center text-sm text-slate-500">{t('No low stock alerts.')}</p>
                                )}
                            </div>

                            <div className="border-t border-slate-100 p-3 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsNotificationsOpen(false);
                                        onTabChange && onTabChange('stock');
                                    }}
                                    className="w-full rounded-xl bg-primary-50 px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-100 dark:bg-primary-500/10 dark:text-primary-300 dark:hover:bg-primary-500/20"
                                >
                                    {t('Manage stock')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="relative" ref={profileRef}>
                    <div 
                        className="flex items-center gap-3 pl-4 border-l border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded-xl transition-all"
                        onClick={() => setIsProfileOpen(!isProfileOpen)}
                    >
                        <div className="text-right hidden sm:block">
                            <p className="text-sm font-semibold text-slate-800 dark:text-white">{user?.name || 'User'}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{user?.role?.replace('_', ' ') || 'Role'}</p>
                        </div>
                        {user?.avatar ? (
                            <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-white dark:ring-slate-800 shadow-md">
                                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                            </div>
                        ) : (
                            <div className="w-10 h-10 bg-gradient-to-tr from-primary-500 to-purple-500 rounded-full flex items-center justify-center shadow-md text-white font-bold ring-2 ring-white dark:ring-slate-800">
                                <User className="w-5 h-5" />
                            </div>
                        )}
                        <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${isProfileOpen ? 'rotate-180' : ''}`} />
                    </div>

                    {/* Profile Dropdown */}
                    {isProfileOpen && (
                        <div className="absolute right-0 mt-3 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden outline-none transform opacity-100 scale-100 transition-all origin-top-right z-50">
                            {/* Profile Header */}
                            <div className="p-5 flex flex-col items-center bg-gradient-to-b from-primary-50/50 to-transparent dark:from-primary-900/10 dark:to-transparent border-b border-slate-100 dark:border-slate-800">
                                {user?.avatar ? (
                                    <div className="w-20 h-20 rounded-full overflow-hidden ring-4 ring-white dark:ring-slate-800 shadow-lg mb-3 relative group">
                                        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                            <Edit3 className="w-5 h-5 text-white" />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="w-20 h-20 bg-gradient-to-tr from-primary-500 to-purple-500 rounded-full flex items-center justify-center shadow-lg text-white font-bold ring-4 ring-white dark:ring-slate-800 mb-3 relative group text-2xl cursor-pointer">
                                        <span className="group-hover:hidden transition-all">{user?.name?.charAt(0) || <User className="w-8 h-8" />}</span>
                                        <Edit3 className="w-6 h-6 text-white hidden group-hover:block transition-all" />
                                    </div>
                                )}
                                <h3 className="text-lg font-bold text-slate-800 dark:text-white capitalize">{user?.name || 'User'}</h3>
                                <p className="text-sm font-medium text-primary-500 bg-primary-50 dark:bg-primary-500/10 px-3 py-1 rounded-full mt-2 capitalize">
                                    {user?.role?.replace('_', ' ') || 'Role'}
                                </p>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 truncate w-full text-center">
                                    {user?.email || 'user@example.com'}
                                </p>
                            </div>

                            {/* Menu Items */}
                            <div className="p-2">
                                <button 
                                    onClick={() => {
                                        setIsProfileOpen(false);
                                        onTabChange && onTabChange('profile');
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors text-left"
                                >
                                    <User className="w-4 h-4 text-slate-400" />
                                    <span>{t('My Profile')}</span>
                                </button>
                                <button 
                                    onClick={() => {
                                        setIsProfileOpen(false);
                                        onTabChange && onTabChange('settings');
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors text-left"
                                >
                                    <Settings className="w-4 h-4 text-slate-400" />
                                    <span>{t('Account Settings')}</span>
                                </button>
                                
                                <div className="h-px bg-slate-100 dark:bg-slate-800 my-2 mx-2"></div>
                                
                                <button 
                                    onClick={() => {
                                        setIsProfileOpen(false);
                                        logout && logout();
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors text-left"
                                >
                                    <LogOut className="w-4 h-4" />
                                    <span>{t('Sign Out')}</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
