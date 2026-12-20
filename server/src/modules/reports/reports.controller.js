import { ApiResponse } from '../../shared/utils/ApiResponse.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { generateReport, toCsv } from './reports.service.js';

export const getReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const report = await generateReport(type, req.query);

  if (req.query.format === 'csv') {
    const csv = toCsv(report.columns, report.rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report.csv"`);
    return res.status(200).send(csv);
  }

  return ApiResponse.ok(report, `${report.title} generated`).send(res);
});
