import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as categoryService from './category.service.js';
import { logAuditEvent } from '../audit-logs/auditLog.service.js';

export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body);
  await logAuditEvent({
    req,
    action: 'CREATE',
    module: 'categories',
    entityId: category.id,
    entityName: category.name,
    newValues: req.body,
    description: `Created category "${category.name}"`,
  });
  return ApiResponse.created({ category }, 'Category created successfully').send(res);
});

export const listCategories = asyncHandler(async (req, res) => {
  const { categories, meta } = await categoryService.listCategories(req.query);
  return ApiResponse.ok({ categories }, 'Categories retrieved successfully', meta).send(res);
});

export const getCategoryById = asyncHandler(async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);
  return ApiResponse.ok({ category }, 'Category retrieved successfully').send(res);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  await logAuditEvent({
    req,
    action: 'UPDATE',
    module: 'categories',
    entityId: category.id,
    entityName: category.name,
    newValues: req.body,
    description: `Updated category "${category.name}"`,
  });
  return ApiResponse.ok({ category }, 'Category updated successfully').send(res);
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.deleteCategory(req.params.id);
  await logAuditEvent({
    req,
    action: 'DELETE',
    module: 'categories',
    entityId: category.id,
    entityName: category.name,
    previousValues: category,
    description: `Deleted category "${category.name}"`,
  });
  return ApiResponse.ok({ category }, 'Category deleted successfully').send(res);
});
