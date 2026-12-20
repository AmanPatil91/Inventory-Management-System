import { createBrowserRouter } from 'react-router-dom';
import DefaultLayout from '../layouts/DefaultLayout';
import ProtectedRoute from './ProtectedRoute';
import DashboardPage from '../../features/dashboard/pages/DashboardPage';
import LoginPage from '../../features/auth/pages/LoginPage';
import UsersPage from '../../features/auth/pages/UsersPage';
import CategoriesPage from '../../features/categories/pages/CategoriesPage';
import ProductsPage from '../../features/products/pages/ProductsPage';
import ProductFormPage from '../../features/products/pages/ProductFormPage';
import ProductDetailsPage from '../../features/products/pages/ProductDetailsPage';
import InventoryPage from '../../features/inventory/pages/InventoryPage';
import StockAdjustmentPage from '../../features/inventory/pages/StockAdjustmentPage';
import StockMovementsPage from '../../features/inventory/pages/StockMovementsPage';
import LowStockPage from '../../features/inventory/pages/LowStockPage';
import ProductStockDetailsPage from '../../features/inventory/pages/ProductStockDetailsPage';
import SuppliersPage from '../../features/suppliers/pages/SuppliersPage';
import SupplierFormPage from '../../features/suppliers/pages/SupplierFormPage';
import SupplierDetailsPage from '../../features/suppliers/pages/SupplierDetailsPage';
import CustomersPage from '../../features/customers/pages/CustomersPage';
import CustomerFormPage from '../../features/customers/pages/CustomerFormPage';
import CustomerDetailsPage from '../../features/customers/pages/CustomerDetailsPage';
import PurchasesPage from '../../features/purchases/pages/PurchasesPage';
import PurchaseFormPage from '../../features/purchases/pages/PurchaseFormPage';
import PurchaseDetailsPage from '../../features/purchases/pages/PurchaseDetailsPage';
import SalesPage from '../../features/sales/pages/SalesPage';
import SaleFormPage from '../../features/sales/pages/SaleFormPage';
import SaleDetailsPage from '../../features/sales/pages/SaleDetailsPage';
import ReportsPage from '../../features/reports/pages/ReportsPage';
import NotificationsPage from '../../features/notifications/pages/NotificationsPage';
import AuditLogsPage from '../../features/audit-logs/pages/AuditLogsPage';
import { PERMISSIONS, ROLES } from '../../shared/utils/permissions';

const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <DefaultLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.DASHBOARD_VIEW}>
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'products',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PRODUCTS_VIEW}>
            <ProductsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'products/new',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PRODUCTS_MANAGE}>
            <ProductFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'products/:id',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PRODUCTS_VIEW}>
            <ProductDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'products/:id/edit',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PRODUCTS_MANAGE}>
            <ProductFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'categories',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.CATEGORIES_VIEW}>
            <CategoriesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inventory',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.INVENTORY_VIEW}>
            <InventoryPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inventory/adjust',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.INVENTORY_MANAGE}>
            <StockAdjustmentPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inventory/movements',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.INVENTORY_VIEW}>
            <StockMovementsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inventory/alerts',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.INVENTORY_VIEW}>
            <LowStockPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inventory/products/:productId',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.INVENTORY_VIEW}>
            <ProductStockDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'purchases',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PURCHASES_VIEW}>
            <PurchasesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'purchases/new',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PURCHASES_MANAGE}>
            <PurchaseFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'purchases/:id',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PURCHASES_VIEW}>
            <PurchaseDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'purchases/:id/edit',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.PURCHASES_MANAGE}>
            <PurchaseFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'sales',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SALES_VIEW}>
            <SalesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'sales/new',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SALES_MANAGE}>
            <SaleFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'sales/:id',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SALES_VIEW}>
            <SaleDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'sales/:id/edit',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SALES_MANAGE}>
            <SaleFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'suppliers',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SUPPLIERS_VIEW}>
            <SuppliersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'suppliers/new',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SUPPLIERS_MANAGE}>
            <SupplierFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'suppliers/:id',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SUPPLIERS_VIEW}>
            <SupplierDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'suppliers/:id/edit',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.SUPPLIERS_MANAGE}>
            <SupplierFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'customers',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.CUSTOMERS_VIEW}>
            <CustomersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'customers/new',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.CUSTOMERS_MANAGE}>
            <CustomerFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'customers/:id',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.CUSTOMERS_VIEW}>
            <CustomerDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'customers/:id/edit',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.CUSTOMERS_MANAGE}>
            <CustomerFormPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.REPORTS_VIEW}>
            <ReportsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'notifications',
        element: (
          <ProtectedRoute requiredPermission={PERMISSIONS.NOTIFICATIONS_VIEW}>
            <NotificationsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'users',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <UsersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'audit-logs',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AuditLogsPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
]);

export default router;
