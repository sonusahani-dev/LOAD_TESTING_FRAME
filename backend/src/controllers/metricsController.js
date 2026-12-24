const { TestRun, Metrics } = require('../models');
const { prometheusService } = require('../services');
const { register } = require('../config/prometheus');
const logger = require('../utils/logger');

/**
 * Metrics Controller
 * Handles metrics retrieval and Prometheus endpoint
 */
class MetricsController {
    /**
     * Get Prometheus metrics endpoint
     * GET /metrics
     */
    async getPrometheusMetrics(req, res) {
        try {
            res.set('Content-Type', register.contentType);
            res.end(await register.metrics());
        } catch (error) {
            logger.error(`Prometheus metrics failed: ${error.message}`);
            res.status(500).end(error.message);
        }
    }

    /**
     * Get metrics for a specific test run
     * GET /api/metrics/runs/:runId
     */
    async getTestRunMetrics(req, res) {
        try {
            const { runId } = req.params;
            const { metricType, startTime, endTime } = req.query;

            const testRun = await TestRun.findById(runId).populate('test', 'name');

            if (!testRun) {
                return res.status(404).json({
                    success: false,
                    error: 'Test run not found',
                });
            }

            // Get metrics from database
            const query = { testRun: runId };
            if (metricType) query.metricType = metricType;
            if (startTime || endTime) {
                query.timestamp = {};
                if (startTime) query.timestamp.$gte = new Date(startTime);
                if (endTime) query.timestamp.$lte = new Date(endTime);
            }

            const metrics = await Metrics.find(query)
                .sort({ timestamp: 1 })
                .limit(1000);

            res.json({
                success: true,
                data: {
                    testRun: {
                        id: testRun._id,
                        testName: testRun.test?.name,
                        status: testRun.status,
                        startedAt: testRun.startedAt,
                        completedAt: testRun.completedAt,
                    },
                    metrics,
                },
            });
        } catch (error) {
            logger.error(`Get test run metrics failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get metrics from Prometheus for a test
     * GET /api/metrics/prometheus/:testName
     */
    async getPrometheusTestMetrics(req, res) {
        try {
            const { testName } = req.params;
            const { startTime, endTime } = req.query;

            const start = startTime ? new Date(startTime) : new Date(Date.now() - 3600000);
            const end = endTime ? new Date(endTime) : new Date();

            const metrics = await prometheusService.getTestMetrics(testName, start, end);

            res.json({
                success: true,
                data: metrics,
            });
        } catch (error) {
            logger.error(`Get Prometheus metrics failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get infrastructure metrics from Node Exporter
     * GET /api/metrics/infrastructure
     */
    async getInfrastructureMetrics(req, res) {
        try {
            const { startTime, endTime } = req.query;

            const start = startTime ? new Date(startTime) : new Date(Date.now() - 3600000);
            const end = endTime ? new Date(endTime) : new Date();

            const metrics = await prometheusService.getInfraMetrics(start, end);

            res.json({
                success: true,
                data: metrics,
            });
        } catch (error) {
            logger.error(`Get infrastructure metrics failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get current system health
     * GET /api/metrics/health
     */
    async getSystemHealth(req, res) {
        try {
            const health = await prometheusService.getCurrentHealth();

            const services = {
                prometheus: await prometheusService.checkHealth(),
            };

            res.json({
                success: true,
                data: {
                    system: health,
                    services,
                    timestamp: new Date(),
                },
            });
        } catch (error) {
            logger.error(`Get system health failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get aggregated metrics for a test run
     * GET /api/metrics/runs/:runId/summary
     */
    async getTestRunSummary(req, res) {
        try {
            const { runId } = req.params;

            const testRun = await TestRun.findById(runId)
                .populate('test', 'name engine')
                .select('+logs');

            if (!testRun) {
                return res.status(404).json({
                    success: false,
                    error: 'Test run not found',
                });
            }

            // Get aggregated metrics
            const aggregations = await Metrics.aggregate([
                { $match: { testRun: testRun._id } },
                {
                    $group: {
                        _id: '$metricType',
                        min: { $min: '$value' },
                        max: { $max: '$value' },
                        avg: { $avg: '$value' },
                        count: { $sum: 1 },
                    },
                },
            ]);

            res.json({
                success: true,
                data: {
                    testRun,
                    aggregations: aggregations.reduce((acc, item) => {
                        acc[item._id] = {
                            min: item.min,
                            max: item.max,
                            avg: item.avg,
                            count: item.count,
                        };
                        return acc;
                    }, {}),
                },
            });
        } catch (error) {
            logger.error(`Get test run summary failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get real-time metrics stream
     * GET /api/metrics/stream/:testName
     */
    async streamMetrics(req, res) {
        try {
            const { testName } = req.params;

            // Set up SSE headers
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');
            res.flushHeaders();

            // Send initial connection message
            res.write(`data: ${JSON.stringify({ type: 'connected', testName })}\n\n`);

            // Poll Prometheus every 5 seconds
            const interval = setInterval(async () => {
                try {
                    const now = new Date();
                    const fiveSecondsAgo = new Date(now - 5000);

                    const metrics = await prometheusService.getTestMetrics(
                        testName,
                        fiveSecondsAgo,
                        now
                    );

                    res.write(`data: ${JSON.stringify({ type: 'metrics', data: metrics })}\n\n`);
                } catch (error) {
                    res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
                }
            }, 5000);

            // Clean up on client disconnect
            req.on('close', () => {
                clearInterval(interval);
                res.end();
            });
        } catch (error) {
            logger.error(`Stream metrics failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get available metric names
     * GET /api/metrics/available
     */
    async getAvailableMetrics(req, res) {
        try {
            const metricNames = await prometheusService.getAllMetricNames();

            // Filter for load testing related metrics
            const loadTestMetrics = metricNames.filter(name =>
                name.startsWith('k6_') ||
                name.startsWith('jmeter_') ||
                name.startsWith('load_test_')
            );

            res.json({
                success: true,
                data: {
                    loadTestMetrics,
                    total: metricNames.length,
                },
            });
        } catch (error) {
            logger.error(`Get available metrics failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get Prometheus targets status
     * GET /api/metrics/targets
     */
    async getTargets(req, res) {
        try {
            const targets = await prometheusService.getTargets();

            res.json({
                success: true,
                data: targets,
            });
        } catch (error) {
            logger.error(`Get targets failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }
}

module.exports = new MetricsController();
