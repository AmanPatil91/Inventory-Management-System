import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as productService from './product.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  await logAuditEvent({
    req,
    action: 'CREATE',
    module: 'products',
    entityId: product.id,
    entityName: product.name,
    newValues: req.body,
    description: `Created product "${product.name}" (${product.sku})`,
  });
  return ApiResponse.created({ product }, 'Product created successfully').send(res);
});

export const listProducts = asyncHandler(async (req, res) => {
  const { products, meta } = await productService.listProducts(req.query);
  return ApiResponse.ok({ products }, 'Products retrieved successfully', meta).send(res);
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.params.id);
  return ApiResponse.ok({ product }, 'Product retrieved successfully').send(res);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  await logAuditEvent({
    req,
    action: 'UPDATE',
    module: 'products',
    entityId: product.id,
    entityName: product.name,
    newValues: req.body,
    description: `Updated product "${product.name}" (${product.sku})`,
  });
  return ApiResponse.ok({ product }, 'Product updated successfully').send(res);
});

export const updateProductStatus = asyncHandler(async (req, res) => {
  const product = await productService.updateProductStatus(req.params.id, req.body.isActive);
  await logAuditEvent({
    req,
    action: product.isActive ? 'ACTIVATE' : 'DEACTIVATE',
    module: 'products',
    entityId: product.id,
    entityName: product.name,
    newValues: { isActive: product.isActive },
    description: `${product.isActive ? 'Activated' : 'Deactivated'} product "${product.name}"`,
  });
  return ApiResponse.ok({ product }, 'Product status updated successfully').send(res);
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const { action, product, message } = await productService.deleteOrDeactivateProduct(req.params.id);
  await logAuditEvent({
    req,
    action: action === 'deactivated' ? 'DEACTIVATE' : 'DELETE',
    module: 'products',
    entityId: product.id,
    entityName: product.name,
    previousValues: { sku: product.sku, name: product.name },
    description: `${action === 'deactivated' ? 'Deactivated' : 'Deleted'} product "${product.name}"`,
  });
  return ApiResponse.ok({ action, product }, message).send(res);
});
