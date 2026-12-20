import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import * as dashboardService from './dashboard.service.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardData(req.query);
  return ApiResponse.ok(data, 'Dashboard analytics retrieved').send(res);
});
