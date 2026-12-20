import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { runGlobalSearch } from './search.service.js';

export const search = asyncHandler(async (req, res) => {
  const data = await runGlobalSearch(req.user, req.query);
  return ApiResponse.ok(data, 'Search completed').send(res);
});
