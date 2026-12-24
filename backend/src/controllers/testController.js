const { Test, TestRun, Metrics } = require('../models');
const { k6Service, jmeterService, grafanaService } = require('../services');
const { metrics: promMetrics } = require('../config/prometheus');
const logger = require('../utils/logger');

/**
 * Test Controller
 * Handles CRUD operations and test execution
 */
class TestController {
    /**
     * Create a new test
     * POST /api/tests
     */
    async createTest(req, res) {
        try {
            const testData = {
                ...req.body,
                createdBy: req.user?._id,
            };

            // Generate script/test plan based on engine
            if (testData.engine === 'k6') {
                testData.k6Script = k6Service.generateScript(testData);
            } else if (testData.engine === 'jmeter') {
                const jmx = jmeterService.generateTestPlan(testData);
                const filepath = await jmeterService.saveTestPlan(jmx, 'new');
                testData.jmeterTestPlan = filepath;
            }

            const test = await Test.create(testData);

            logger.info(`Test created: ${test._id} - ${test.name}`);

            res.status(201).json({
                success: true,
                data: test,
            });
        } catch (error) {
            logger.error(`Create test failed: ${error.message}`);
            res.status(400).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get all tests
     * GET /api/tests
     */
    async getAllTests(req, res) {
        try {
            const { status, engine, type, page = 1, limit = 10, search } = req.query;

            const query = {};

            if (status) query.status = status;
            if (engine) query.engine = engine;
            if (type) query.type = type;
            if (search) {
                query.$text = { $search: search };
            }

            const tests = await Test.find(query)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(parseInt(limit))
                .populate('createdBy', 'name email');

            const total = await Test.countDocuments(query);

            res.json({
                success: true,
                data: tests,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit),
                },
            });
        } catch (error) {
            logger.error(`Get tests failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get a single test by ID
     * GET /api/tests/:id
     */
    async getTest(req, res) {
        try {
            const test = await Test.findById(req.params.id)
                .populate('createdBy', 'name email');

            if (!test) {
                return res.status(404).json({
                    success: false,
                    error: 'Test not found',
                });
            }

            res.json({
                success: true,
                data: test,
            });
        } catch (error) {
            logger.error(`Get test failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Update a test
     * PUT /api/tests/:id
     */
    async updateTest(req, res) {
        try {
            const test = await Test.findByIdAndUpdate(
                req.params.id,
                req.body,
                { new: true, runValidators: true }
            );

            if (!test) {
                return res.status(404).json({
                    success: false,
                    error: 'Test not found',
                });
            }

            // Regenerate script if configuration changed
            if (req.body.config || req.body.targetUrl) {
                if (test.engine === 'k6') {
                    test.k6Script = k6Service.generateScript(test);
                    await test.save();
                }
            }

            logger.info(`Test updated: ${test._id}`);

            res.json({
                success: true,
                data: test,
            });
        } catch (error) {
            logger.error(`Update test failed: ${error.message}`);
            res.status(400).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Delete a test
     * DELETE /api/tests/:id
     */
    async deleteTest(req, res) {
        try {
            const test = await Test.findByIdAndDelete(req.params.id);

            if (!test) {
                return res.status(404).json({
                    success: false,
                    error: 'Test not found',
                });
            }

            // Also delete related test runs and metrics
            await TestRun.deleteMany({ test: req.params.id });
            await Metrics.deleteMany({ test: req.params.id });

            logger.info(`Test deleted: ${req.params.id}`);

            res.json({
                success: true,
                message: 'Test deleted successfully',
            });
        } catch (error) {
            logger.error(`Delete test failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Execute a test
     * POST /api/tests/:id/run
     */
    async runTest(req, res) {
        try {
            const test = await Test.findById(req.params.id);

            if (!test) {
                return res.status(404).json({
                    success: false,
                    error: 'Test not found',
                });
            }

            // Increment run count
            test.runCount += 1;
            test.lastRunAt = new Date();
            await test.save();

            // Create test run record
            const testRun = await TestRun.create({
                test: test._id,
                runNumber: test.runCount,
                engine: test.engine,
                status: 'pending',
                configSnapshot: {
                    virtualUsers: test.config.virtualUsers,
                    duration: test.config.duration,
                    targetUrl: test.targetUrl,
                },
                triggeredBy: req.body.triggeredBy || 'manual',
                triggeredByUser: req.user?._id,
            });

            // Update metrics
            promMetrics.activeTestsGauge.inc();

            // Start test execution asynchronously
            this.executeTestAsync(test, testRun);

            logger.info(`Test execution started: ${test._id} - Run #${test.runCount}`);

            res.json({
                success: true,
                message: 'Test execution started',
                data: {
                    testRun,
                    testId: test._id,
                },
            });
        } catch (error) {
            logger.error(`Run test failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Execute test asynchronously
     * @private
     */
    async executeTestAsync(test, testRun) {
        const startTime = Date.now();

        try {
            testRun.status = 'running';
            testRun.startedAt = new Date();
            await testRun.save();

            logger.info(`Starting test execution: ${test.name} (${test.engine})`);

            let result;

            if (test.engine === 'k6') {
                // Generate and save k6 script
                if (!test.k6Script) {
                    test.k6Script = k6Service.generateScript(test);
                    await test.save();
                }

                const scriptPath = await k6Service.saveScript(test.k6Script, test._id);
                logger.info(`k6 script saved to: ${scriptPath}`);

                result = await k6Service.executeTest(scriptPath, {
                    vus: test.config.virtualUsers,
                    duration: test.config.duration,
                });

                logger.info(`k6 test completed with exit code: ${result.exitCode}`);

            } else if (test.engine === 'jmeter') {
                // Generate and save JMeter test plan if needed
                if (!test.jmeterTestPlan) {
                    const jmx = jmeterService.generateTestPlan(test);
                    const filepath = await jmeterService.saveTestPlan(jmx, test._id);
                    test.jmeterTestPlan = filepath;
                    await test.save();
                }

                result = await jmeterService.executeTest(test.jmeterTestPlan, {
                    threads: test.config.virtualUsers,
                    duration: test.config.duration,
                });

                logger.info(`JMeter test completed with exit code: ${result.exitCode}`);
            }

            // Parse and save metrics
            const parsedMetrics = test.engine === 'k6'
                ? k6Service.parseMetrics(result?.result || [])
                : (result?.result || { totalRequests: 0, successfulRequests: 0, failedRequests: 0 });

            const duration = (Date.now() - startTime) / 1000;

            testRun.status = 'completed';
            testRun.completedAt = new Date();
            testRun.durationFormatted = `${Math.round(duration)}s`;
            testRun.summary = {
                totalRequests: parsedMetrics.totalRequests || 0,
                successfulRequests: parsedMetrics.successfulRequests || 0,
                failedRequests: parsedMetrics.failedRequests || 0,
                responseTime: parsedMetrics.responseTime || {},
                errorRate: (parsedMetrics.failedRequests || 0) / (parsedMetrics.totalRequests || 1),
            };
            testRun.thresholds = testRun.thresholds || {};
            testRun.thresholds.passed = !result?.exitCode;

            // Update Prometheus metrics
            promMetrics.testExecutionCounter.inc({
                test_name: test.name,
                status: 'completed',
                engine: test.engine,
            });
            promMetrics.testDurationHistogram.observe(
                { test_name: test.name, engine: test.engine },
                duration
            );

            logger.info(`Test execution completed: ${test.name} - ${parsedMetrics.totalRequests} requests in ${duration}s`);

        } catch (error) {
            // Handle both Error objects and plain objects (from k6Service rejection)
            const errorMessage = error.message || error.error || JSON.stringify(error) || 'Unknown error';
            logger.error(`Test execution error: ${errorMessage}`);

            // Log full error details
            if (error.stack) {
                logger.error(error.stack);
            } else {
                logger.error(`Full error object: ${JSON.stringify(error, null, 2)}`);
            }

            // Log stderr if available (contains k6/jmeter output)
            if (error.stderr) {
                logger.error(`Process stderr: ${error.stderr}`);
            }

            testRun.status = 'failed';
            testRun.completedAt = new Date();
            testRun.durationFormatted = `${Math.round((Date.now() - startTime) / 1000)}s`;
            testRun.error = {
                message: errorMessage,
                stack: error.stack,
                stderr: error.stderr,
            };

            promMetrics.testExecutionCounter.inc({
                test_name: test.name,
                status: 'failed',
                engine: test.engine,
            });
        } finally {
            try {
                await testRun.save();
                logger.info(`TestRun ${testRun._id} saved with status: ${testRun.status}`);
            } catch (saveError) {
                logger.error(`Failed to save TestRun: ${saveError.message}`);
            }
            promMetrics.activeTestsGauge.dec();
        }
    }

    /**
     * Stop a running test
     * POST /api/tests/:id/stop
     */
    async stopTest(req, res) {
        try {
            const testRun = await TestRun.findOne({
                test: req.params.id,
                status: 'running',
            }).sort({ createdAt: -1 });

            if (!testRun) {
                return res.status(404).json({
                    success: false,
                    error: 'No running test found',
                });
            }

            // Stop the test based on engine
            const test = await Test.findById(req.params.id);
            let stopped = false;

            if (test.engine === 'k6') {
                stopped = k6Service.stopTest(testRun.runNumber.toString());
            } else if (test.engine === 'jmeter') {
                stopped = jmeterService.stopTest(testRun.runNumber.toString());
            }

            testRun.status = 'cancelled';
            testRun.completedAt = new Date();
            await testRun.save();

            promMetrics.activeTestsGauge.dec();

            logger.info(`Test stopped: ${req.params.id}`);

            res.json({
                success: true,
                message: 'Test stopped successfully',
            });
        } catch (error) {
            logger.error(`Stop test failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get test runs for a test
     * GET /api/tests/:id/runs
     */
    async getTestRuns(req, res) {
        console.log('[DEBUG] getTestRuns called with id:', req.params.id);
        try {
            const testId = req.params.id;
            const { page = 1, limit = 10 } = req.query;

            console.log('[DEBUG] About to query TestRun with testId:', testId);

            // Check if ID is valid MongoDB ObjectId format
            if (!testId || !testId.match(/^[0-9a-fA-F]{24}$/)) {
                console.log('[DEBUG] Invalid test ID format');
                return res.status(400).json({
                    success: false,
                    error: 'Invalid test ID format',
                });
            }

            const runs = await TestRun.find({ test: testId })
                .sort({ createdAt: -1 })
                .skip((parseInt(page) - 1) * parseInt(limit))
                .limit(parseInt(limit))
                .lean();

            const total = await TestRun.countDocuments({ test: testId });

            res.json({
                success: true,
                data: runs || [],
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit)),
                },
            });
        } catch (error) {
            logger.error(`Get test runs failed: ${error.message}`);
            logger.error(error.stack);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get available test scenarios/templates
     * GET /api/tests/templates
     */
    async getTemplates(req, res) {
        try {
            const { engine = 'k6' } = req.query;

            const templates = engine === 'k6'
                ? k6Service.getScenarios()
                : jmeterService.getThreadGroups();

            res.json({
                success: true,
                data: templates,
            });
        } catch (error) {
            logger.error(`Get templates failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Create Grafana dashboard for test
     * POST /api/tests/:id/dashboard
     */
    async createDashboard(req, res) {
        try {
            const test = await Test.findById(req.params.id);

            if (!test) {
                return res.status(404).json({
                    success: false,
                    error: 'Test not found',
                });
            }

            const dashboard = await grafanaService.createTestDashboard(test);

            res.json({
                success: true,
                data: {
                    dashboardUrl: grafanaService.getDashboardUrl(dashboard.uid),
                    ...dashboard,
                },
            });
        } catch (error) {
            logger.error(`Create dashboard failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }
}

module.exports = new TestController();
