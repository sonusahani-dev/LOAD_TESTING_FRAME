const client = require('prom-client');

/**
 * Prometheus Metrics Configuration
 * Sets up custom metrics for the load testing framework
 */

// Create a Registry
const register = new client.Registry();

// Add default metrics (CPU, memory, etc.)
client.collectDefaultMetrics({ register });

// Custom Metrics

// Test execution counter
const testExecutionCounter = new client.Counter({
    name: 'load_test_executions_total',
    help: 'Total number of load test executions',
    labelNames: ['test_name', 'status', 'engine'],
});

// Test duration histogram
const testDurationHistogram = new client.Histogram({
    name: 'load_test_duration_seconds',
    help: 'Duration of load test executions in seconds',
    labelNames: ['test_name', 'engine'],
    buckets: [10, 30, 60, 120, 300, 600, 1200, 3600],
});

// Virtual users gauge
const virtualUsersGauge = new client.Gauge({
    name: 'load_test_virtual_users',
    help: 'Current number of virtual users',
    labelNames: ['test_name'],
});

// Request rate gauge
const requestRateGauge = new client.Gauge({
    name: 'load_test_requests_per_second',
    help: 'Current requests per second',
    labelNames: ['test_name', 'endpoint'],
});

// Response time histogram
const responseTimeHistogram = new client.Histogram({
    name: 'load_test_response_time_ms',
    help: 'Response time distribution in milliseconds',
    labelNames: ['test_name', 'endpoint', 'status_code'],
    buckets: [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
});

// Error rate gauge
const errorRateGauge = new client.Gauge({
    name: 'load_test_error_rate',
    help: 'Current error rate percentage',
    labelNames: ['test_name', 'error_type'],
});

// Active tests gauge
const activeTestsGauge = new client.Gauge({
    name: 'load_test_active_count',
    help: 'Number of currently running load tests',
});

// Register all custom metrics
register.registerMetric(testExecutionCounter);
register.registerMetric(testDurationHistogram);
register.registerMetric(virtualUsersGauge);
register.registerMetric(requestRateGauge);
register.registerMetric(responseTimeHistogram);
register.registerMetric(errorRateGauge);
register.registerMetric(activeTestsGauge);

module.exports = {
    register,
    metrics: {
        testExecutionCounter,
        testDurationHistogram,
        virtualUsersGauge,
        requestRateGauge,
        responseTimeHistogram,
        errorRateGauge,
        activeTestsGauge,
    },
};
