const express = require('express');
const router = express.Router();
const { reportController } = require('../controllers');
const { auth, optionalAuth } = require('../middleware/auth');

/**
 * Report Routes
 * @route /api/reports
 */

// Generate report for a test run
router.get('/:runId', optionalAuth, reportController.generateReport.bind(reportController));

// Compare two test runs
router.get('/compare', optionalAuth, reportController.compareRuns.bind(reportController));

// Get trends for a test
router.get('/trends/:testId', optionalAuth, reportController.getTrends.bind(reportController));

module.exports = router;
