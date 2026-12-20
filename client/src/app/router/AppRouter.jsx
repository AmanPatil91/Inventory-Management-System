import { createBrowserRouter } from 'react-router-dom';
import DashboardLayout from '../features/dashboard/layout/DashboardLayout';
import DashboardPage from '../features/dashboard/pages/DashboardPage';
import LoginPage from '../features/auth/pages/LoginPage';

const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: <DashboardLayout />,
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: 'products',
        element: <div className="p-4">Products</div>,
      },
      {
        path: 'categories',
        element: <div className="p-4">Categories</div>,
      },
      {
        path: 'inventory',
        element: <div className="p-4">Inventory</div>,
      },
      {
        path: 'purchases',
        element: <div className="p-4">Purchases</div>,
      },
      {
        path: 'sales',
        element: <div className="p-4">Sales</div>,
      },
      {
        path: 'suppliers',
        element: <div className="p-4">Suppliers</div>,
      },
      {
        path: 'customers',
        element: <div className="p-4">Customers</div>,
      },
      {
        path: 'reports',
        element: <div className="p-4">Reports</div>,
      },
      {
        path: 'notifications',
        element: <div className="p-4">Notifications</div>,
      },
    ],
  },
]);

export default router;
