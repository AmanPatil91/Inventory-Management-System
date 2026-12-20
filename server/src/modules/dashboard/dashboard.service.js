import { Product } from '../products/product.model.js';
import { Customer } from '../customers/customer.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { Purchase } from '../purchases/purchase.model.js';
import { Sale } from '../sales/sale.model.js';
import { StockMovement } from '../inventory/stockMovement.model.js';
import { fromCents, toCents } from '../../shared/utils/money.js';

function roundMoney(val) {
  return fromCents(toCents(val || 0));
}

function pctChange(current, previous) {
  const prev = Number(previous || 0);
  if (prev <= 0) return null; // Indicate unavailable instead of inventing %
  return Math.round(((Number(current || 0) - prev) / prev) * 1000) / 10;
}

export function resolveDateRange({ period = 'last_30_days', startDate, endDate } = {}) {
  const now = new Date();
  let start;
  let end = endDate ? new Date(endDate) : new Date(now);
  end.setHours(23, 59, 59, 999);

  switch (period) {
    case 'today':
    case 'daily':
      start = new Date(now);
      start.setHours(0, 0, 0, 0);
      break;
    case 'last_7_days':
    case 'weekly':
      start = new Date(now);
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      break;
    case 'last_90_days':
      start = new Date(now);
      start.setDate(start.getDate() - 89);
      start.setHours(0, 0, 0, 0);
      break;
    case 'current_month':
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      break;
    case 'previous_month':
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      break;
    case 'financial_year': {
      // Indian Financial Year: April 1 to March 31
      const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      start = new Date(fyStartYear, 3, 1, 0, 0, 0, 0);
      end = new Date(fyStartYear + 1, 2, 31, 23, 59, 59, 999);
      break;
    }
    case 'all_time':
      start = new Date(2000, 0, 1, 0, 0, 0, 0);
      end = new Date(now);
      end.setHours(23, 59, 59, 999);
      break;
    case 'current_year':
    case 'yearly':
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      break;
    case 'custom':
      if (startDate) {
        start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
      } else {
        start = new Date(now);
        start.setDate(start.getDate() - 29);
        start.setHours(0, 0, 0, 0);
      }
      break;
    case 'last_30_days':
    case 'monthly':
    default:
      start = new Date(now);
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      break;
  }

  const durationMs = Math.max(end.getTime() - start.getTime(), 86_400_000);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);

  return { start, end, prevStart, prevEnd, period };
}

export async function getDashboardData(query = {}) {
  const { start, end, prevStart, prevEnd, period } = resolveDateRange(query);
  const dateFilter = { $gte: start, $lte: end };
  const prevDateFilter = { $gte: prevStart, $lte: prevEnd };
  const groupFormat =
    period === 'current_year' || period === 'yearly' || period === 'financial_year' || period === 'all_time'
      ? '%Y-%m'
      : '%Y-%m-%d';

  const [
    totalProducts,
    totalCustomers,
    totalSuppliers,
    inventoryAgg,
    salesTotalsAgg,
    prevSalesAgg,
    purchasesTotalsAgg,
    prevPurchasesAgg,
    receivablesAgg,
    payablesAgg,
    salesOverTime,
    purchasesOverTime,
    topSellingProducts,
    leastSellingProducts,
    categoryWiseSales,
    categoryWiseInventory,
    paymentStatusDistribution,
    customerPerformance,
    supplierPerformance,
    activeProductsForDeadStock,
    periodSalesItems,
    recentSales,
    recentPurchases,
    lowStockAlerts,
    recentStockMovements,
    outstandingCustomers,
    outstandingSuppliers,
  ] = await Promise.all([
    Product.countDocuments({ isActive: true }),
    Customer.countDocuments({ isActive: true }),
    Supplier.countDocuments({ isActive: true }),
    Product.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalInventoryValue: { $sum: { $multiply: ['$currentStock', '$purchasePrice'] } },
          retailInventoryValue: { $sum: { $multiply: ['$currentStock', '$sellingPrice'] } },
          totalUnits: { $sum: '$currentStock' },
          outOfStockCount: { $sum: { $cond: [{ $lte: ['$currentStock', 0] }, 1, 0] } },
          lowStockCount: {
            $sum: {
              $cond: [
                { $and: [{ $gt: ['$currentStock', 0] }, { $lte: ['$currentStock', '$minimumStockLevel'] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: dateFilter } },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$grandTotal' },
          cashCollected: { $sum: '$paidAmount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: prevDateFilter } },
      { $group: { _id: null, revenue: { $sum: '$grandTotal' } } },
    ]),
    Purchase.aggregate([
      { $match: { status: 'received', purchaseDate: dateFilter } },
      {
        $group: {
          _id: null,
          total: { $sum: '$grandTotal' },
          cashPaid: { $sum: '$paidAmount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Purchase.aggregate([
      { $match: { status: 'received', purchaseDate: prevDateFilter } },
      { $group: { _id: null, total: { $sum: '$grandTotal' } } },
    ]),
    Customer.aggregate([{ $group: { _id: null, pending: { $sum: '$outstandingReceivableBalance' } } }]),
    Supplier.aggregate([{ $group: { _id: null, pending: { $sum: '$outstandingPayableBalance' } } }]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: dateFilter } },
      {
        $group: {
          _id: { $dateToString: { format: groupFormat, date: '$invoiceDate' } },
          sales: { $sum: '$grandTotal' },
          cashCollected: { $sum: '$paidAmount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, label: '$_id', sales: 1, cashCollected: 1, count: 1 } },
    ]),
    Purchase.aggregate([
      { $match: { status: 'received', purchaseDate: dateFilter } },
      {
        $group: {
          _id: { $dateToString: { format: groupFormat, date: '$purchaseDate' } },
          purchases: { $sum: '$grandTotal' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, label: '$_id', purchases: 1, count: 1 } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: dateFilter } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          sku: { $first: '$items.sku' },
          quantitySold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
      { $project: { _id: 0, productId: '$_id', name: 1, sku: 1, quantitySold: 1, revenue: 1 } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: dateFilter } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          sku: { $first: '$items.sku' },
          quantitySold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { quantitySold: 1, revenue: 1 } },
      { $limit: 5 },
      { $project: { _id: 0, productId: '$_id', name: 1, sku: 1, quantitySold: 1, revenue: 1 } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: dateFilter } },
      { $unwind: '$items' },
      {
        $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'prod' },
      },
      { $unwind: { path: '$prod', preserveNullAndEmptyArrays: true } },
      {
        $lookup: { from: 'categories', localField: 'prod.category', foreignField: '_id', as: 'cat' },
      },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$cat.name',
          quantitySold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { revenue: -1 } },
      { $project: { _id: 0, category: { $ifNull: ['$_id', 'Uncategorized'] }, quantitySold: 1, revenue: 1 } },
    ]),
    Product.aggregate([
      { $match: { isActive: true } },
      { $lookup: { from: 'categories', localField: 'category', foreignField: '_id', as: 'cat' } },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$cat.name',
          productCount: { $sum: 1 },
          totalUnits: { $sum: '$currentStock' },
          valuation: { $sum: { $multiply: ['$currentStock', '$purchasePrice'] } },
        },
      },
      { $sort: { valuation: -1 } },
      { $project: { _id: 0, category: { $ifNull: ['$_id', 'Uncategorized'] }, productCount: 1, totalUnits: 1, valuation: 1 } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: '$paymentStatus', count: { $sum: 1 }, amount: { $sum: '$grandTotal' } } },
      { $project: { _id: 0, status: '$_id', count: 1, amount: 1 } },
    ]),
    Sale.aggregate([
      { $match: { status: 'completed', invoiceDate: dateFilter } },
      {
        $group: {
          _id: '$customer',
          orders: { $sum: 1 },
          totalRevenue: { $sum: '$grandTotal' },
          totalPaid: { $sum: '$paidAmount' },
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'cust' } },
      { $unwind: { path: '$cust', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          customerId: '$_id',
          name: { $ifNull: ['$cust.name', 'Unknown'] },
          orders: 1,
          totalRevenue: 1,
          totalPaid: 1,
        },
      },
    ]),
    Purchase.aggregate([
      { $match: { status: 'received', purchaseDate: dateFilter } },
      {
        $group: {
          _id: '$supplier',
          orders: { $sum: 1 },
          totalPurchased: { $sum: '$grandTotal' },
          totalPaid: { $sum: '$paidAmount' },
        },
      },
      { $sort: { totalPurchased: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'suppliers', localField: '_id', foreignField: '_id', as: 'sup' } },
      { $unwind: { path: '$sup', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          supplierId: '$_id',
          name: { $ifNull: ['$sup.name', 'Unknown'] },
          orders: 1,
          totalPurchased: 1,
          totalPaid: 1,
        },
      },
    ]),
    Product.find({ isActive: true, currentStock: { $gt: 0 } }).select('name sku currentStock purchasePrice minimumStockLevel'),
    Sale.find({ status: 'completed', invoiceDate: dateFilter }).select('invoiceDate items grandTotal paidAmount'),
    Sale.find().populate('customer', 'name').sort({ createdAt: -1 }).limit(5),
    Purchase.find().populate('supplier', 'name').sort({ createdAt: -1 }).limit(5),
    Product.find({ isActive: true, $expr: { $lte: ['$currentStock', '$minimumStockLevel'] } }).sort({ currentStock: 1 }).limit(5),
    StockMovement.find().populate('product', 'name sku').populate('performedBy', 'name').sort({ timestamp: -1 }).limit(5),
    Customer.find({ outstandingReceivableBalance: { $gt: 0 } }).sort({ outstandingReceivableBalance: -1 }).limit(5),
    Supplier.find({ outstandingPayableBalance: { $gt: 0 } }).sort({ outstandingPayableBalance: -1 }).limit(5),
  ]);

  const inv = inventoryAgg[0] || {};
  const salesSum = salesTotalsAgg[0] || {};
  const prevSales = prevSalesAgg[0] || {};
  const purchSum = purchasesTotalsAgg[0] || {};
  const prevPurch = prevPurchasesAgg[0] || {};
  const recSum = receivablesAgg[0] || {};
  const paySum = payablesAgg[0] || {};

  // Exact integer-cents COGS & Gross Profit calculation using actual Product.purchasePrice
  const costMap = new Map(
    (activeProductsForDeadStock || []).map((p) => [String(p._id), toCents(p.purchasePrice)])
  );
  let totalCogsCents = 0;
  let periodRevenueCents = 0;
  const soldProductIds = new Set();
  const profitByLabel = new Map();

  for (const s of periodSalesItems || []) {
    const revCents = toCents(s.grandTotal);
    const cashCents = toCents(s.paidAmount);
    periodRevenueCents += revCents;
    let saleCogsCents = 0;

    for (const item of s.items || []) {
      soldProductIds.add(String(item.product));
      const unitCostCents = costMap.get(String(item.product)) ?? 0;
      saleCogsCents += Math.round(unitCostCents * Number(item.quantity || 0));
    }
    totalCogsCents += saleCogsCents;

    const d = s.invoiceDate ? new Date(s.invoiceDate) : null;
    if (d) {
      const label =
        period === 'current_year' || period === 'yearly'
          ? d.toISOString().slice(0, 7)
          : d.toISOString().slice(0, 10);
      const bucket = profitByLabel.get(label) || { label, revenueCents: 0, cogsCents: 0, cashCents: 0 };
      bucket.revenueCents += revCents;
      bucket.cogsCents += saleCogsCents;
      bucket.cashCents += cashCents;
      profitByLabel.set(label, bucket);
    }
  }

  const grossProfitCents = periodRevenueCents - totalCogsCents;
  const totalInvValue = roundMoney(inv.totalInventoryValue);
  const inventoryTurnover =
    totalInvValue > 0 ? Math.round((fromCents(totalCogsCents) / totalInvValue) * 100) / 100 : null;

  const deadStockProducts = (activeProductsForDeadStock || [])
    .filter((p) => !soldProductIds.has(String(p._id)))
    .slice(0, 5)
    .map((p) => ({
      id: String(p._id),
      name: p.name,
      sku: p.sku,
      currentStock: p.currentStock,
      valuation: roundMoney(Number(p.currentStock || 0) * Number(p.purchasePrice || 0)),
    }));

  const grossProfitTrends = [...profitByLabel.values()]
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((b) => ({
      label: b.label,
      revenue: fromCents(b.revenueCents),
      cogs: fromCents(b.cogsCents),
      grossProfit: fromCents(b.revenueCents - b.cogsCents),
      cashCollected: fromCents(b.cashCents),
    }));

  // Combined time series for Sales vs Purchases chart
  const seriesMap = new Map();
  for (const row of salesOverTime) {
    seriesMap.set(row.label, {
      label: row.label,
      sales: roundMoney(row.sales),
      revenue: roundMoney(row.sales),
      cashCollected: roundMoney(row.cashCollected),
      purchases: 0,
    });
  }
  for (const row of purchasesOverTime) {
    const existing = seriesMap.get(row.label) || {
      label: row.label,
      sales: 0,
      revenue: 0,
      cashCollected: 0,
      purchases: 0,
    };
    existing.purchases = roundMoney(row.purchases);
    seriesMap.set(row.label, existing);
  }
  const combinedSeries = [...seriesMap.values()].sort((a, b) => a.label.localeCompare(b.label));

  const totalRevenue = roundMoney(salesSum.revenue);
  const totalPurchases = roundMoney(purchSum.total);

  return {
    range: { period, startDate: start.toISOString(), endDate: end.toISOString() },
    kpis: {
      totalProducts,
      totalInventoryValue: totalInvValue,
      retailInventoryValue: roundMoney(inv.retailInventoryValue),
      totalUnits: inv.totalUnits || 0,
      totalSales: totalRevenue,
      totalRevenue,
      revenueChangePct: pctChange(totalRevenue, prevSales.revenue),
      cashCollected: roundMoney(salesSum.cashCollected),
      salesCount: salesSum.count || 0,
      totalPurchases,
      purchasesChangePct: pctChange(totalPurchases, prevPurch.total),
      cashPaid: roundMoney(purchSum.cashPaid),
      purchasesCount: purchSum.count || 0,
      grossProfit: fromCents(grossProfitCents),
      cogs: fromCents(totalCogsCents),
      inventoryTurnover,
      totalCustomers,
      totalSuppliers,
      lowStockProducts: inv.lowStockCount || 0,
      outOfStockProducts: inv.outOfStockCount || 0,
      pendingReceivables: roundMoney(recSum.pending),
      pendingPayables: roundMoney(paySum.pending),
    },
    charts: {
      salesAndPurchasesOverTime: combinedSeries,
      salesOverTime: salesOverTime.map((r) => ({ ...r, sales: roundMoney(r.sales), cashCollected: roundMoney(r.cashCollected) })),
      purchasesOverTime: purchasesOverTime.map((r) => ({ ...r, purchases: roundMoney(r.purchases) })),
      monthlyRevenue: combinedSeries.map((r) => ({ label: r.label, revenue: r.revenue, cashCollected: r.cashCollected })),
      grossProfitTrends,
      paymentCollectionTrends: salesOverTime.map((r) => ({ label: r.label, cashCollected: roundMoney(r.cashCollected) })),
      topSellingProducts: topSellingProducts.map((r) => ({ ...r, revenue: roundMoney(r.revenue) })),
      leastSellingProducts: leastSellingProducts.map((r) => ({ ...r, revenue: roundMoney(r.revenue) })),
      categoryWiseSales: categoryWiseSales.map((r) => ({ ...r, revenue: roundMoney(r.revenue) })),
      categoryWiseInventory: categoryWiseInventory.map((r) => ({ ...r, valuation: roundMoney(r.valuation) })),
      paymentStatusDistribution: paymentStatusDistribution.map((r) => ({ ...r, amount: roundMoney(r.amount) })),
    },
    performance: {
      deadStockProducts,
      customerPerformance: customerPerformance.map((r) => ({
        ...r,
        totalRevenue: roundMoney(r.totalRevenue),
        totalPaid: roundMoney(r.totalPaid),
      })),
      supplierPerformance: supplierPerformance.map((r) => ({
        ...r,
        totalPurchased: roundMoney(r.totalPurchased),
        totalPaid: roundMoney(r.totalPaid),
      })),
    },
    recent: {
      sales: recentSales,
      purchases: recentPurchases,
      lowStockAlerts,
      stockMovements: recentStockMovements,
      outstandingCustomers,
      outstandingSuppliers,
    },
  };
}
