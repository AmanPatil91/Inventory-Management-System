import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validateRequest } from '../../middlewares/validateRequest.js';
import {
  importModuleParamSchema,
  importPreviewSchema,
  listHistorySchema,
} from './import.validation.js';
import * as importController from './import.controller.js';

const router = Router();
router.use(authenticate);

router.get('/history', validateRequest(listHistorySchema), importController.listHistory);
router.get('/templates/:module', validateRequest(importModuleParamSchema), importController.downloadTemplate);
router.post('/:module/preview', validateRequest(importPreviewSchema), importController.previewImport);
router.post('/:module/commit', validateRequest(importPreviewSchema), importController.commitImport);

export default router;
