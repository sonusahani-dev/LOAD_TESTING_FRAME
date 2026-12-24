/**
 * k6 Configuration
 * Default settings and options for k6 load tests
 */
const path = require('path');

const k6Config = {
    // Binary path (uses system PATH by default)
    binaryPath: process.env.K6_BINARY_PATH || 'k6',

    // Directory to store k6 scripts - MUST be absolute path
    scriptsPath: process.env.K6_SCRIPTS_PATH || path.resolve(__dirname, '../../k6-scripts'),

    // Default test options
    defaultOptions: {
        // Stages for ramping up/down VUs
        stages: [
            { duration: '30s', target: 10 },
            { duration: '1m', target: 50 },
            { duration: '30s', target: 0 },
        ],

        // Thresholds for pass/fail criteria
        thresholds: {
            http_req_duration: ['p(95)<500'],
            http_req_failed: ['rate<0.1'],
        },

        // System tags to include
        systemTags: ['method', 'status', 'url', 'name'],
    },

    // Output configuration for Prometheus
    prometheusOutput: {
        enabled: true,
        pushGatewayUrl: process.env.PROMETHEUS_PUSHGATEWAY_URL || 'http://localhost:9091',
    },

    // Scenarios templates
    scenarios: {
        smoke: {
            executor: 'constant-vus',
            vus: 1,
            duration: '1m',
        },
        load: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '5m', target: 100 },
                { duration: '10m', target: 100 },
                { duration: '5m', target: 0 },
            ],
        },
        stress: {
            executor: 'ramping-arrival-rate',
            startRate: 1,
            timeUnit: '1s',
            preAllocatedVUs: 50,
            maxVUs: 200,
            stages: [
                { duration: '2m', target: 10 },
                { duration: '5m', target: 50 },
                { duration: '2m', target: 100 },
                { duration: '5m', target: 100 },
                { duration: '5m', target: 0 },
            ],
        },
        spike: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '10s', target: 100 },
                { duration: '1m', target: 100 },
                { duration: '10s', target: 1000 },
                { duration: '3m', target: 1000 },
                { duration: '10s', target: 100 },
                { duration: '3m', target: 100 },
                { duration: '10s', target: 0 },
            ],
        },
        soak: {
            executor: 'constant-vus',
            vus: 100,
            duration: '4h',
        },
    },
};

module.exports = k6Config;
