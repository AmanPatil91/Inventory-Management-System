import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts';
import { LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatCurrency, formatDate, formatNumber } from '../../../shared/utils';
import { useTheme } from '../../../app/providers/ThemeContext';
import { fetchDashboard } from '../dashboardApi';

const PIE_COLORS = ['#22c55e', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];

const KPICard = ({ title, value, subtitle, changePct, valueClass = 'text-neutral-900' }) => (
  <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-neutral-500 text-xs font-medium uppercase tracking-wide">{title}</h3>
      {typeof changePct === 'number' && (
        <span
          className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
            changePct >= 0 ? 'bg-success-50 text-success-600' : 'bg-error-50 text-error-600'
          }`}
        >
          {changePct >= 0 ? '+' : ''}
          {changePct}%
        </span>
      )}
    </div>
    <p className={`text-2xl font-bold mt-2 ${valueClass}`}>{value}</p>
    {subtitle && <p className="text-xs text-neutral-400 mt-1">{subtitle}</p>}
  </div>
);

const ChartCard = ({ title, empty, children }) => (
  <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
    <h3 className="text-sm font-semibold text-neutral-800 mb-4">{title}</h3>
    {empty ? (
      <div className="h-56 flex items-center justify-center text-sm text-neutral-400">
        No data for the selected period.
      </div>
    ) : (
      <div className="h-56 w-full">{children}</div>
    )}
  </div>
);

export default function DashboardPage() {
  const { isDark } = useTheme();
  const axisColor = isDark ? '#94a3b8' : '#737373';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1e293b' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e5e5e5',
    color: isDark ? '#f8fafc' : '#171717',
    borderRadius: '0.5rem',
  };

  const [period, setPeriod] = useState('last_30_days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { period };
      if (period === 'custom') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      const res = await fetchDashboard(params);
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load dashboard analytics');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-7 w-72 rounded bg-neutral-200 animate-pulse" />
            <div className="h-4 w-96 rounded bg-neutral-100 animate-pulse" />
          </div>
          <div className="h-9 w-40 rounded bg-neutral-200 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="bg-white p-5 rounded-xl border border-neutral-200 space-y-3">
              <div className="h-3 w-24 rounded bg-neutral-200 animate-pulse" />
              <div className="h-7 w-32 rounded bg-neutral-200 animate-pulse" />
              <div className="h-3 w-28 rounded bg-neutral-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const performance = data?.performance || {};
  const recent = data?.recent || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Business Analytics Dashboard</h1>
          <p className="text-neutral-500 text-sm">
            Live metrics computed from completed transactions (cancelled excluded).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
          >
            <option value="today">Today</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="last_90_days">Last 90 Days</option>
            <option value="current_month">This Month</option>
            <option value="previous_month">Previous Month</option>
            <option value="financial_year">This Financial Year</option>
            <option value="current_year">Current Year</option>
            <option value="all_time">All Time</option>
            <option value="custom">Custom Range</option>
          </select>
          {period === 'custom' && (
            <>
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2 py-2 text-sm border border-neutral-300 rounded-md bg-white"
              />
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2 py-2 text-sm border border-neutral-300 rounded-md bg-white"
              />
            </>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard
          title="Total Revenue"
          value={formatCurrency(kpis.totalRevenue ?? kpis.totalSales)}
          changePct={kpis.revenueChangePct}
          subtitle={`Cash collected: ${formatCurrency(kpis.cashCollected)}`}
        />
        <KPICard
          title="Total Purchases"
          value={formatCurrency(kpis.totalPurchases)}
          changePct={kpis.purchasesChangePct}
          subtitle={`${formatNumber(kpis.purchasesCount)} received`}
        />
        <KPICard
          title="Gross Profit"
          value={formatCurrency(kpis.grossProfit)}
          subtitle={`COGS: ${formatCurrency(kpis.cogs)}`}
          valueClass="text-success-600"
        />
        <KPICard
          title="Inventory Valuation"
          value={formatCurrency(kpis.totalInventoryValue)}
          subtitle={
            kpis.inventoryTurnover !== null && kpis.inventoryTurnover !== undefined
              ? `Turnover: ${kpis.inventoryTurnover}x`
              : 'Turnover: N/A'
          }
        />
        <KPICard
          title="Total Products"
          value={formatNumber(kpis.totalProducts)}
          subtitle={`${formatNumber(kpis.totalUnits)} units`}
        />
        <KPICard title="Customers" value={formatNumber(kpis.totalCustomers)} />
        <KPICard title="Suppliers" value={formatNumber(kpis.totalSuppliers)} />
        <KPICard
          title="Low Stock"
          value={formatNumber(kpis.lowStockProducts)}
          subtitle={`Out of stock: ${formatNumber(kpis.outOfStockProducts)}`}
          valueClass="text-warning-600"
        />
        <KPICard
          title="Pending Receivables"
          value={formatCurrency(kpis.pendingReceivables)}
          valueClass="text-primary-700"
        />
        <KPICard
          title="Pending Payables"
          value={formatCurrency(kpis.pendingPayables)}
          valueClass="text-error-600"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Sales vs Purchases Trends" empty={!charts.salesAndPurchasesOverTime?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.salesAndPurchasesOverTime}>
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatCurrency(value)} />
              <Legend />
              <XAxis dataKey="label" stroke={axisColor} fontSize={12} />
              <YAxis stroke={axisColor} fontSize={12} />
              <Bar dataKey="sales" name="Sales" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="purchases" name="Purchases" fill={isDark ? '#64748b' : '#a3a3a3'} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Gross Profit & Revenue Trends" empty={!charts.grossProfitTrends?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={charts.grossProfitTrends}>
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatCurrency(value)} />
              <Legend />
              <XAxis dataKey="label" stroke={axisColor} fontSize={12} />
              <YAxis stroke={axisColor} fontSize={12} />
              <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#3b82f6" strokeWidth={2} />
              <Line type="monotone" dataKey="grossProfit" name="Gross Profit" stroke="#22c55e" strokeWidth={2} />
              <Line type="monotone" dataKey="cashCollected" name="Cash Collected" stroke="#f59e0b" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Top-Selling Products" empty={!charts.topSellingProducts?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.topSellingProducts} layout="vertical">
              <Tooltip contentStyle={tooltipStyle} />
              <XAxis type="number" stroke={axisColor} fontSize={12} />
              <YAxis type="category" dataKey="name" width={110} stroke={axisColor} fontSize={12} />
              <Bar dataKey="revenue" name="Revenue" fill="#22c55e" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Category-wise Sales" empty={!charts.categoryWiseSales?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.categoryWiseSales}>
              <Tooltip contentStyle={tooltipStyle} />
              <XAxis dataKey="category" stroke={axisColor} fontSize={12} />
              <YAxis stroke={axisColor} fontSize={12} />
              <Bar dataKey="revenue" name="Sales Revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Category-wise Inventory Valuation" empty={!charts.categoryWiseInventory?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.categoryWiseInventory}>
              <Tooltip contentStyle={tooltipStyle} />
              <XAxis dataKey="category" stroke={axisColor} fontSize={12} />
              <YAxis stroke={axisColor} fontSize={12} />
              <Bar dataKey="valuation" name="Cost Valuation" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Payment Status Distribution" empty={!charts.paymentStatusDistribution?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend />
              <Pie data={charts.paymentStatusDistribution} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={75} label>
                {(charts.paymentStatusDistribution || []).map((_, idx) => (
                  <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Advanced Analytics Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <h3 className="text-sm font-semibold text-neutral-800">Least-Selling Products</h3>
          {!charts.leastSellingProducts?.length ? (
            <p className="text-sm text-neutral-400">No sales in selected period.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {charts.leastSellingProducts.map((p, i) => (
                <li key={p.productId || i} className="py-2 flex justify-between">
                  <span className="font-medium text-neutral-800">{p.name}</span>
                  <span className="text-neutral-500">{p.quantitySold} sold · {formatCurrency(p.revenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <h3 className="text-sm font-semibold text-neutral-800">Dead-Stock Products (No Sales in Period)</h3>
          {!performance.deadStockProducts?.length ? (
            <p className="text-sm text-neutral-400">No dead-stock products detected.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {performance.deadStockProducts.map((p) => (
                <li key={p.id} className="py-2 flex justify-between">
                  <Link to={`/products/${p.id}`} className="text-primary-700 hover:underline">{p.name}</Link>
                  <span className="text-warning-600 font-medium">{p.currentStock} units · {formatCurrency(p.valuation)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <h3 className="text-sm font-semibold text-neutral-800">Top Customers</h3>
          {!performance.customerPerformance?.length ? (
            <p className="text-sm text-neutral-400">No customer sales in selected period.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {performance.customerPerformance.map((c, i) => (
                <li key={c.customerId || i} className="py-2 flex justify-between">
                  <span className="font-medium text-neutral-800">{c.name} ({c.orders} orders)</span>
                  <span className="text-primary-700 font-semibold">{formatCurrency(c.totalRevenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <h3 className="text-sm font-semibold text-neutral-800">Top Suppliers</h3>
          {!performance.supplierPerformance?.length ? (
            <p className="text-sm text-neutral-400">No supplier purchases in selected period.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {performance.supplierPerformance.map((s, i) => (
                <li key={s.supplierId || i} className="py-2 flex justify-between">
                  <span className="font-medium text-neutral-800">{s.name} ({s.orders} POs)</span>
                  <span className="text-neutral-700 font-semibold">{formatCurrency(s.totalPurchased)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-neutral-800">Recent Sales</h3>
            <Link to="/sales" className="text-xs text-primary-700 hover:underline">View all</Link>
          </div>
          {!recent.sales?.length ? (
            <p className="text-sm text-neutral-400">No sales recorded yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {recent.sales.map((s) => (
                <li key={s.id || s._id} className="py-2 flex justify-between">
                  <Link to={`/sales/${s.id || s._id}`} className="font-mono text-xs text-primary-700 hover:underline">
                    {s.invoiceNumber}
                  </Link>
                  <span className="text-neutral-600">{s.customer?.name || '—'}</span>
                  <span className="font-medium">{formatCurrency(s.grandTotal)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-neutral-800">Low-Stock Alerts</h3>
            <Link to="/inventory/alerts" className="text-xs text-primary-700 hover:underline">View all</Link>
          </div>
          {!recent.lowStockAlerts?.length ? (
            <p className="text-sm text-neutral-400">All products are sufficiently stocked.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {recent.lowStockAlerts.map((item) => (
                <li key={item.id || item._id} className="py-2 flex justify-between">
                  <span className="font-medium text-neutral-800">{item.name}</span>
                  <span className={item.currentStock <= 0 ? 'text-error-600 font-semibold' : 'text-warning-600 font-semibold'}>
                    {item.currentStock} / min {item.minimumStockLevel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-neutral-800">Recent Stock Movements</h3>
            <Link to="/inventory/movements" className="text-xs text-primary-700 hover:underline">View all</Link>
          </div>
          {!recent.stockMovements?.length ? (
            <p className="text-sm text-neutral-400">No stock movements recorded yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {recent.stockMovements.map((m) => (
                <li key={m.id || m._id} className="py-2 flex justify-between gap-2">
                  <span className="truncate">{m.product?.name || 'Product'}</span>
                  <span className="text-xs text-neutral-500">{formatDate(m.timestamp)}</span>
                  <span className={m.direction === 'in' ? 'text-success-600 font-semibold' : 'text-error-600 font-semibold'}>
                    {m.direction === 'in' ? '+' : '-'}{m.quantity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-neutral-800">Recent Purchases</h3>
            <Link to="/purchases" className="text-xs text-primary-700 hover:underline">View all</Link>
          </div>
          {!recent.purchases?.length ? (
            <p className="text-sm text-neutral-400">No purchases recorded yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {recent.purchases.map((p) => (
                <li key={p.id || p._id} className="py-2 flex justify-between">
                  <Link to={`/purchases/${p.id || p._id}`} className="font-mono text-xs text-primary-700 hover:underline">
                    {p.purchaseNumber}
                  </Link>
                  <span className="text-neutral-600">{p.supplier?.name || '—'}</span>
                  <span className="font-medium">{formatCurrency(p.grandTotal)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
