import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../providers/AuthContext';
import { LoadingSpinner } from '../../shared/components/ui/uiComponents';

export default function ProtectedRoute({ children, requiredPermission, allowedRoles }) {
  const { isAuthenticated, loading, hasPermission, hasRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !hasRole(...allowedRoles)) {
    return (
      <div className="p-8">
        <div className="max-w-lg rounded-xl border border-error-200 bg-error-50 p-6">
          <h2 className="text-lg font-semibold text-error-600">Access Denied</h2>
          <p className="mt-1 text-sm text-neutral-700">
            Your role does not have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="p-8">
        <div className="max-w-lg rounded-xl border border-error-200 bg-error-50 p-6">
          <h2 className="text-lg font-semibold text-error-600">Access Denied</h2>
          <p className="mt-1 text-sm text-neutral-700">
            You do not have the required permission to view this module.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
