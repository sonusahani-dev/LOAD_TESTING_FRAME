const express = require('express');
const router = express.Router();

const testRoutes = require('./testRoutes');
const metricsRoutes = require('./metricsRoutes');
const reportRoutes = require('./reportRoutes');
const userRoutes = require('./userRoutes');

/**
 * API Router Index
 * Mounts all route modules
 */

// API version prefix
const API_PREFIX = '/api';

// Mount routes
router.use(`${API_PREFIX}/tests`, testRoutes);
router.use(`${API_PREFIX}/metrics`, metricsRoutes);
router.use(`${API_PREFIX}/reports`, reportRoutes);
router.use(`${API_PREFIX}/users`, userRoutes);

// Health check endpoint
router.get(`${API_PREFIX}/health`, (req, res) => {
    res.json({
        success: true,
        message: 'Load Testing Framework API is running',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
    });
});

// API documentation endpoint
router.get(`${API_PREFIX}`, (req, res) => {
    res.json({
        success: true,
        message: 'Load Testing Framework API',
        version: '1.0.0',
        endpoints: {
            tests: `${API_PREFIX}/tests`,
            metrics: `${API_PREFIX}/metrics`,
            reports: `${API_PREFIX}/reports`,
            users: `${API_PREFIX}/users`,
            health: `${API_PREFIX}/health`,
            prometheusMetrics: '/metrics',
        },
        documentation: 'https://github.com/your-repo/load-testing-framework#readme',
    });
});

module.exports = router;
