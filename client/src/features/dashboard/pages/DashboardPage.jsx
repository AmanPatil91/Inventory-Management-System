import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts';

const KPICard = ({ title, value, change, trend }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-100">
    <h3 className="text-neutral-500 text-sm font-medium">{title}</h3>
    <div className="flex items-baseline gap-1 mt-2">
      <span className="text-2xl font-bold text-neutral-900">{value}</span>
      <span className={`text-sm font-medium ${trend === 'up' ? 'text-success-500' : 'text-error-500'}`}>
        {change}
      </span>
    </div>
  </div>
);

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function DashboardPage() {
  const data = [
    { name: 'Mon', sales: 4000, purchases: 2400 },
    { name: 'Tue', sales: 3000, purchases: 1398 },
    { name: 'Wed', sales: 2000, purchases: 9600 },
    { name: 'Thu', sales: 2780, purchases: 3900 },
    { name: 'Fri', sales: 1890, purchases: 4800 },
    { name: 'Sat', sales: 2390, purchases: 3800 },
    { name: 'Sun', sales: 3490, purchases: 4300 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Dashboard</h1>
        <p className="text-neutral-500 text-sm">Welcome back to your inventory dashboard.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Total Products" value="1,240" change="+12%" trend="up" />
        <KPICard title="Orders" value="842" change="+5%" trend="up" />
        <KPICard title="Low Stock" value="34" change="-2%" trend="down" />
        <KPICard title="Revenue" value="$42.5k" change="+18%" trend="up" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-100 lg:col-span-2">
          <h3 className="text-neutral-500 text-sm font-medium mb-4">Sales Overview</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <Tooltip />
                <XAxis dataKey="name" stroke="#a3a3a3" axisLine={false} tickLine={false} />
                <YAxis stroke="#a3a3a3" axisLine={false} tickLine={false} />
                <Bar dataKey="sales" radius={[4, 4, 0, 0]} fill="#3b82f6" />
                <Bar dataKey="purchases" radius={[4, 4, 0, 0]} fill="#a3a3a3" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-100">
          <h3 className="text-neutral-500 text-sm font-medium mb-4">Recent Activity</h3>
          <ul className="space-y-4">
            {['New product added', 'Order completed', 'Low stock alert', 'Supplier updated'].map((item, i) => (
              <li key={i} className="flex items-center justify-between p-3 rounded-lg border border-neutral-100">
                <span className="text-sm text-neutral-700">{item}</span>
                <span className="text-xs text-neutral-400">Just now</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
