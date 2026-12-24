const express = require('express');
const router = express.Router();
const { testController } = require('../controllers');
const { optionalAuth } = require('../middleware/auth');
const { testValidation, commonValidation } = require('../middleware/validation');

/**
 * Test Routes
 * @route /api/tests
 * Note: Using optionalAuth for development. Switch to auth for production.
 */

// Get test templates/scenarios
router.get('/templates', testController.getTemplates.bind(testController));

// CRUD operations
router.post('/', optionalAuth, testValidation.create, testController.createTest.bind(testController));
router.get('/', optionalAuth, testController.getAllTests.bind(testController));
router.get('/:id', commonValidation.mongoId, testController.getTest.bind(testController));
router.put('/:id', optionalAuth, testValidation.update, testController.updateTest.bind(testController));
router.delete('/:id', optionalAuth, commonValidation.mongoId, testController.deleteTest.bind(testController));

// Test execution
router.post('/:id/run', optionalAuth, commonValidation.mongoId, testController.runTest.bind(testController));
router.post('/:id/stop', optionalAuth, commonValidation.mongoId, testController.stopTest.bind(testController));

// Test runs
router.get('/:id/runs', commonValidation.mongoId, testController.getTestRuns.bind(testController));

// Grafana dashboard
router.post('/:id/dashboard', optionalAuth, commonValidation.mongoId, testController.createDashboard.bind(testController));

module.exports = router;

