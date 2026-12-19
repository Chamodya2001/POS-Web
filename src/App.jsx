import React, { useState } from 'react';
import Layout from './components/Layout';
import POSPage from './pages/POSPage';
import Dashboard from './pages/Dashboard';
import OrdersPage from './pages/OrdersPage';
import CustomersPage from './pages/CustomersPage';
import SettingsPage from './pages/SettingsPage';
import LoginPage from './pages/LoginPage';
import { CartProvider } from './context/CartContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProductProvider } from './context/ProductContext';
import ProductsPage from './pages/ProductsPage';
import LandingPage from './pages/LandingPage';
import AddEmploymentPage from './pages/AddEmploymentPage';
import AddCustomerPage from './pages/AddCustomerPage';
import CustomerProfilePage from './pages/CustomerProfilePage';
import EmployeeReportPage from './pages/EmployeeReportPage';
import SuppliersPage from './pages/SuppliersPage';
import AddSupplierPage from './pages/AddSupplierPage';
import StockManagementPage from './pages/StockManagementPage';
import AddStockPage from './pages/AddStockPage';
import CategoriesPage from './pages/CategoriesPage';
import StockHistoryPage from './pages/StockHistoryPage';
import EmployeesPage from './pages/EmployeesPage';
import UserProfilePage from './pages/UserProfilePage';
import { LanguageProvider } from './context/LanguageContext';

const AppContent = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentView, setCurrentView] = useState('landing');
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [selectedStockId, setSelectedStockId] = useState(null);
  const { user } = useAuth();
  const [lastUserRole, setLastUserRole] = React.useState(null);

  React.useEffect(() => {
    if (user && user.role !== lastUserRole) {
      if (user.role === 'admin') {
        setActiveTab('pos');
      } else if (user.role === 'super_admin' && !lastUserRole) {
        setActiveTab('dashboard');
      }
      setLastUserRole(user.role);
    } else if (!user) {
      setLastUserRole(null);
    }
  }, [user, lastUserRole]);

  // If we are in landing mode and not logged in, show landing page
  if (currentView === 'landing' && !user) {
    return <LandingPage onStart={() => setCurrentView('admin')} />;
  }

  // If we are in admin mode but not logged in, show login
  if (currentView === 'admin' && !user) {
    return <LoginPage onBack={() => setCurrentView('landing')} />;
  }

  // If logged in, show app layout
  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'pos' && <POSPage />}
      {activeTab === 'dashboard' && <Dashboard onNavigate={setActiveTab} />}
      {activeTab === 'orders' && user?.role !== 'admin' && <OrdersPage />}
      {activeTab === 'customers' && (
        <CustomersPage
          onAddCustomer={() => setActiveTab('add-customer')}
          onViewProfile={(id) => {
            setSelectedCustomerId(id);
            setActiveTab('customer-profile');
          }}
        />
      )}
      {activeTab === 'products' && (
        <ProductsPage
          initialCategoryId={selectedCategoryId}
          onClearFilter={() => setSelectedCategoryId(null)}
        />
      )}
      {activeTab === 'settings' && <SettingsPage />}
      {activeTab === 'employment' && user?.role !== 'admin' && (
        <AddEmploymentPage onBack={() => setActiveTab('employees')} />
      )}
      {activeTab === 'employee-report' && user?.role !== 'admin' && <EmployeeReportPage />}
      {activeTab === 'add-customer' && <AddCustomerPage />}
      {activeTab === 'customer-profile' && <CustomerProfilePage customerId={selectedCustomerId} onBack={() => setActiveTab('customers')} />}
      {activeTab === 'employees' && user?.role !== 'admin' && (
        <EmployeesPage onAddEmployee={() => setActiveTab('employment')} />
      )}

      {activeTab === 'suppliers' && (
        <SuppliersPage
          onAddSupplier={() => {
            setSelectedSupplier(null);
            setActiveTab('add-supplier');
          }}
          onEditSupplier={(supplier) => {
            console.log("SuppliersPage: Edit button clicked for supplier", supplier);
            setSelectedSupplier(supplier);
            setActiveTab('add-supplier');
          }}
        />
      )}

      {activeTab === 'add-supplier' && (
        <AddSupplierPage
          supplierToEdit={selectedSupplier}
          onBack={() => setActiveTab('suppliers')}
          onSuccess={() => setActiveTab('suppliers')}
        />
      )}

      {activeTab === 'stock' && (
        <StockManagementPage
          onAddStock={() => setActiveTab('add-stock')}
          onViewHistory={(id) => {
            setSelectedStockId(id);
            setActiveTab('stock-history');
          }}
        />
      )}

      {activeTab === 'stock-history' && (
        <StockHistoryPage
          onBack={() => setActiveTab('stock')}
          productId={selectedStockId}
        />
      )}

      {activeTab === 'add-stock' && (
        <AddStockPage
          onBack={() => setActiveTab('stock')}
          onSuccess={() => setActiveTab('stock')}
        />
      )}

      {activeTab === 'categories' && (
        <CategoriesPage
          onViewItems={(id) => {
            setSelectedCategoryId(id);
            setActiveTab('products');
          }}
        />
      )}

      {activeTab === 'profile' && <UserProfilePage />}

      {/* Restricted tabs for admin or undefined tabs */}
      {(['pos', 'dashboard', 'orders', 'customers', 'products', 'settings', 'employment', 'employee-report', 'employees', 'add-customer', 'customer-profile', 'suppliers', 'add-supplier', 'stock', 'add-stock', 'categories', 'stock-history', 'profile'].indexOf(activeTab) === -1 ||
        (['orders', 'employment', 'employee-report', 'employees'].includes(activeTab) && user?.role === 'admin') ||
        (activeTab === 'pos' && user?.role === 'super_admin')) && (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <h2 className="text-2xl font-bold text-slate-800 mb-2">
              {(user?.role === 'admin' && ['orders', 'employment', 'employee-report'].includes(activeTab)) ||
                (activeTab === 'pos' && user?.role === 'super_admin')
                ? 'Access Denied'
                : 'Coming Soon'}
            </h2>
            <p className="text-sm">
              {(user?.role === 'admin' && ['orders', 'employment', 'employee-report'].includes(activeTab)) ||
                (activeTab === 'pos' && user?.role === 'super_admin')
                ? 'You do not have permission to view this page.'
                : `The ${activeTab} module is under development.`}
            </p>
          </div>
        )}
    </Layout>
  );
};

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <CartProvider>
            <ProductProvider>
              <AppContent />
            </ProductProvider>
          </CartProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
