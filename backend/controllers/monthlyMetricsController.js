const Run = require('../models/run');
const TestStatus = require('../models/TestStatus');
const ExceptionData = require('../models/ExceptionData');

const allowedProducts = ['my11circle', 'rummycircle'];

function buildProductRegex(productParam) {
  if (!productParam) return null;
  return new RegExp(`^${productParam}$`, 'i');
}

function lastNDaysDate(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function getTotalRunsInLast30Days(productRegex) {
  const pipeline = [
    {
      $match: {
        timestamp: { $gte: lastNDaysDate(30) },
        ...(productRegex ? { product: productRegex } : {})
      }
    },
    { $group: { _id: null, runIds: { $addToSet: '$runId' } } },
    { $project: { _id: 0, totalRuns: { $size: '$runIds' } } }
  ];
  const result = await Run.aggregate(pipeline);
  return result[0]?.totalRuns || 0;
}

async function getRunsWithExceptionsCount(productRegex) {
  const pipeline = [
    { $match: { createdAt: { $gte: lastNDaysDate(30) } } },
    ...(productRegex
      ? [
          { $lookup: { from: 'runs', localField: 'runId', foreignField: 'runId', as: 'runInfo' } },
          { $unwind: '$runInfo' },
          { $match: { 'runInfo.product': productRegex } }
        ]
      : []),
    { $group: { _id: null, runIds: { $addToSet: '$runId' } } },
    { $project: { _id: 0, runsWithExceptions: { $size: '$runIds' } } }
  ];
  const result = await ExceptionData.aggregate(pipeline);
  return result[0]?.runsWithExceptions || 0;
}

async function getRunTimeStats(productRegex) {
  const pipeline = [
    { $match: { startTime: { $gte: lastNDaysDate(30) }, duration: { $gt: 0 } } },
    ...(productRegex
      ? [
          { $lookup: { from: 'runs', localField: 'runId', foreignField: 'runId', as: 'runInfo' } },
          { $unwind: '$runInfo' },
          { $match: { 'runInfo.product': productRegex } }
        ]
      : []),
    {
      $group: {
        _id: null,
        averageRunTimeMinutes: { $avg: { $divide: ['$duration', 60000] } },
        minRunTime: { $min: { $divide: ['$duration', 60000] } },
        maxRunTime: { $max: { $divide: ['$duration', 60000] } },
        totalRunsWithDuration: { $sum: 1 }
      }
    },
    {
      $project: {
        _id: 0,
        averageRunTimeMinutes: { $round: ['$averageRunTimeMinutes', 2] },
        minRunTime: { $round: ['$minRunTime', 2] },
        maxRunTime: { $round: ['$maxRunTime', 2] },
        totalRunsWithDuration: 1
      }
    }
  ];
  const result = await TestStatus.aggregate(pipeline);
  return result[0] || { averageRunTimeMinutes: 0, minRunTime: 0, maxRunTime: 0, totalRunsWithDuration: 0 };
}

async function getTotalRunHours(productRegex) {
  const pipeline = [
    { $match: { startTime: { $gte: lastNDaysDate(30) }, duration: { $gt: 0 } } },
    ...(productRegex
      ? [
          { $lookup: { from: 'runs', localField: 'runId', foreignField: 'runId', as: 'runInfo' } },
          { $unwind: '$runInfo' },
          { $match: { 'runInfo.product': productRegex } }
        ]
      : []),
    { $group: { _id: null, totalRunTimeHours: { $sum: { $divide: ['$duration', 1000 * 60 * 60] } }, totalRuns: { $sum: 1 } } },
    { $project: { _id: 0, totalRunTimeHours: { $round: ['$totalRunTimeHours', 2] }, totalRuns: 1 } }
  ];
  const result = await TestStatus.aggregate(pipeline);
  return result[0] || { totalRunTimeHours: 0, totalRuns: 0 };
}

async function getMonthlyMetrics(req, res) {
  try {
    const { product } = req.params;
    if (!product || !allowedProducts.includes(product.toLowerCase())) {
      return res.status(400).json({ success: false, error: `Invalid product. Allowed: ${allowedProducts.join(', ')}` });
    }

    const productRegex = buildProductRegex(product);

    const [totalRuns, runsWithExceptions, runTimeStats, totalHours] = await Promise.all([
      getTotalRunsInLast30Days(productRegex),
      getRunsWithExceptionsCount(productRegex),
      getRunTimeStats(productRegex),
      getTotalRunHours(productRegex)
    ]);

    return res.json({
      success: true,
      product,
      range: 'last_30_days',
      metrics: {
        totalRuns,
        runsWithExceptions,
        averageRunTimeMinutes: runTimeStats.averageRunTimeMinutes,
        minRunTimeMinutes: runTimeStats.minRunTime,
        maxRunTimeMinutes: runTimeStats.maxRunTime,
        totalRunsWithDuration: runTimeStats.totalRunsWithDuration,
        totalRunTimeHours: totalHours.totalRunTimeHours,
        totalRunsDurationCount: totalHours.totalRuns
      }
    });
  } catch (err) {
    console.error('[MonthlyMetrics] Failed to compute monthly metrics:', err);
    return res.status(500).json({ success: false, error: 'Failed to compute monthly metrics' });
  }
}

module.exports = {
  getMonthlyMetrics
}; 