import React from 'react';

export const Button = ({ children, variant = 'primary', size = 'md', onClick, className, type = 'button', ...props }) => {
  const baseClasses =
    'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none';

  const variantClasses = {
    primary: 'bg-primary-600 text-white hover:bg-primary-700 focus-visible:ring-primary-500',
    secondary: 'bg-neutral-200 text-neutral-900 hover:bg-neutral-300 focus-visible:ring-neutral-400',
    ghost: 'text-neutral-700 hover:bg-neutral-100 focus-visible:ring-neutral-400',
    danger: 'bg-error-500 text-white hover:bg-error-600 focus-visible:ring-error-500',
  };

  const sizeClasses = {
    sm: 'h-8 rounded-sm text-sm px-3',
    md: 'h-10 rounded-md text-base px-5',
    lg: 'h-12 rounded-lg text-lg px-8',
  };

  return (
    <button
      type={type}
      className={[baseClasses, variantClasses[variant] || variantClasses.primary, sizeClasses[size] || sizeClasses.md, className]
        .filter(Boolean)
        .join(' ')}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
};

export const Input = ({ id, label, type = 'text', placeholder = '', value, onChange, error, className, ...props }) => {
  const generatedId = React.useId();
  const inputId = id || generatedId;

  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-neutral-700">
          {label}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        className={[
          'w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none',
          error ? 'border-error-500' : 'border-neutral-300',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        {...props}
      />
      {error && <p className="text-error-500 text-sm">{error}</p>}
    </div>
  );
};

export const Table = ({ headers = [], data = [], loading = false, error, emptyMessage = 'No data available' }) => {
  if (loading) {
    return <div className="h-48 flex items-center justify-center text-neutral-500">Loading...</div>;
  }
  if (error) {
    return <div className="bg-error-50 text-error-600 p-4 rounded-lg border border-error-200">{error}</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-neutral-600">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} className="text-left p-3 border border-neutral-200 bg-neutral-50 font-medium text-neutral-700">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={Math.max(headers.length, 1)} className="p-6 text-center text-neutral-400 border border-neutral-200">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, i) => (
              <tr key={row.id ?? i} className="text-neutral-700 hover:bg-neutral-50">
                {headers.map((header) => (
                  <td key={header} className="p-3 border border-neutral-200">
                    {row[header]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export const LoadingSpinner = () => (
  <div className="h-16 w-16 inline-flex items-center justify-center" role="status" aria-label="Loading">
    <div className="w-8 h-8 rounded-full border-4 border-neutral-200 border-t-primary-600 animate-spin" />
  </div>
);
