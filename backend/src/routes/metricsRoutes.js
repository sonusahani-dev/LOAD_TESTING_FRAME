const express = require('express');
const router = express.Router();
const { metricsController } = require('../controllers');
const { auth, optionalAuth } = require('../middleware/auth');

/**
 * Metrics Routes
 * @route /api/metrics
 */

// Prometheus metrics endpoint (no auth for scraping)
router.get('/prometheus', metricsController.getPrometheusMetrics.bind(metricsController));

// System health
router.get('/health', metricsController.getSystemHealth.bind(metricsController));

// Available metrics
router.get('/available', metricsController.getAvailableMetrics.bind(metricsController));

// Prometheus targets
router.get('/targets', auth, metricsController.getTargets.bind(metricsController));

// Infrastructure metrics
router.get('/infrastructure', optionalAuth, metricsController.getInfrastructureMetrics.bind(metricsController));

// Test run metrics
router.get('/runs/:runId', metricsController.getTestRunMetrics.bind(metricsController));
router.get('/runs/:runId/summary', metricsController.getTestRunSummary.bind(metricsController));

// Prometheus test metrics
router.get('/prometheus/:testName', metricsController.getPrometheusTestMetrics.bind(metricsController));

// Real-time metrics stream (SSE)
router.get('/stream/:testName', metricsController.streamMetrics.bind(metricsController));

module.exports = router;
