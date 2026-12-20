export const IMPORT_MODULES = Object.freeze([
  'categories',
  'suppliers',
  'customers',
  'purchases',
  'sales',
]);

export const MODULE_SCHEMAS = Object.freeze({
  categories: {
    requiredHeaders: ['name'],
    optionalHeaders: ['description', 'isActive'],
    sampleCsv: [
      'name,description,isActive',
      'Electronics,Electronic devices and accessories,true',
      'Stationery,Office paper and writing supplies,true',
    ].join('\n'),
  },
  suppliers: {
    requiredHeaders: ['name'],
    optionalHeaders: ['companyName', 'phone', 'email', 'address', 'gstin', 'openingPayableBalance', 'notes', 'isActive'],
    sampleCsv: [
      'name,companyName,phone,email,address,gstin,openingPayableBalance,notes,isActive',
      'Acme Supply,Acme Corp,555-0101,sales@acme.example,100 Industrial Way,27AABCU9603R1ZM,0,Primary vendor,true',
    ].join('\n'),
  },
  customers: {
    requiredHeaders: ['name'],
    optionalHeaders: ['companyName', 'phone', 'email', 'address', 'gstin', 'openingReceivableBalance', 'notes', 'isActive'],
    sampleCsv: [
      'name,companyName,phone,email,address,gstin,openingReceivableBalance,notes,isActive',
      'Jane Buyer,Buyer LLC,555-0202,jane@buyer.example,200 Market St,,0,Regular customer,true',
    ].join('\n'),
  },
  purchases: {
    requiredHeaders: ['purchaseNumber', 'purchaseDate', 'sku', 'quantity', 'purchaseRate'],
    optionalHeaders: ['supplierEmail', 'supplierName', 'discount', 'taxPercentage', 'notes'],
    sampleCsv: [
      'purchaseNumber,supplierEmail,supplierName,purchaseDate,sku,quantity,purchaseRate,discount,taxPercentage,notes',
      'PO-IMP-001,sales@acme.example,Acme Supply,2026-12-20,BS-100,10,25.00,0,10,Initial imported draft PO',
    ].join('\n'),
  },
  sales: {
    requiredHeaders: ['invoiceNumber', 'invoiceDate', 'sku', 'quantity', 'sellingPrice'],
    optionalHeaders: ['customerEmail', 'customerName', 'discount', 'taxPercentage', 'notes'],
    sampleCsv: [
      'invoiceNumber,customerEmail,customerName,invoiceDate,sku,quantity,sellingPrice,discount,taxPercentage,notes',
      'INV-IMP-001,jane@buyer.example,Jane Buyer,2026-12-20,BS-100,2,50.00,0,10,Initial imported draft invoice',
    ].join('\n'),
  },
});
