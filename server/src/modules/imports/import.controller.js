import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { MODULE_SCHEMAS } from './importTemplates.js';
import * as importService from './import.service.js';

export const downloadTemplate = asyncHandler(async (req, res) => {
  const { module } = req.params;
  importService.assertImportPermission(req.user, module);
  const schema = MODULE_SCHEMAS[module];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${module}-template.csv"`);
  return res.status(200).send(schema.sampleCsv);
});

export const previewImport = asyncHandler(async (req, res) => {
  const result = await importService.previewImport(req.user, req.params.module, req.body);
  return ApiResponse.ok(result, 'CSV preview generated').send(res);
});

export const commitImport = asyncHandler(async (req, res) => {
  const result = await importService.commitImport(req.user, req.params.module, req.body, req);
  return ApiResponse.created(result, 'CSV import completed').send(res);
});

export const listHistory = asyncHandler(async (req, res) => {
  const { history, meta } = await importService.listImportHistory(req.query);
  return ApiResponse.ok({ history }, 'Import history retrieved', meta).send(res);
});
