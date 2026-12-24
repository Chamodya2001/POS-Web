import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout = ({ children, activeTab, onTabChange }) => {
    // Removed internal state for activeTab

    return (
        <div className="h-[100dvh] bg-slate-50/50 dark:bg-slate-950 flex overflow-hidden">
            <Sidebar activeTab={activeTab} onTabChange={onTabChange} />

            <div className="flex-1 min-w-0 flex flex-col md:ml-64 transition-all duration-300 h-full relative">
                <Header onTabChange={onTabChange} />

                <main className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto custom-scrollbar pt-20 px-3 pb-24 sm:px-4 md:px-6 md:pb-6">
                    <div className="max-w-[1600px] min-h-full mx-auto md:h-full">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
