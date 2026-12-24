const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const k6Config = require('../config/k6');
const logger = require('../utils/logger');

/**
 * k6 Service
 * Manages k6 test execution, script generation, and result parsing
 */
class K6Service {
    constructor() {
        this.activeProcesses = new Map();
        this.scriptsPath = k6Config.scriptsPath;
    }

    /**
     * Generate a k6 script from test configuration
     * @param {Object} test - Test configuration object
     * @returns {string} Generated k6 script content
     */
    generateScript(test) {
        const { targetUrl, config, name } = test;
        const { virtualUsers, duration, stages, thresholds, headers, body, method } = config;

        // Build stages configuration
        let stagesConfig = stages && stages.length > 0
            ? stages
            : [
                { duration: `${Math.floor(duration * 0.1)}s`, target: virtualUsers },
                { duration: `${Math.floor(duration * 0.8)}s`, target: virtualUsers },
                { duration: `${Math.floor(duration * 0.1)}s`, target: 0 },
            ];

        // Build headers object
        const headersStr = headers && headers.size > 0
            ? JSON.stringify(Object.fromEntries(headers), null, 2)
            : '{ "Content-Type": "application/json" }';

        // Build body if needed
        const bodyStr = body ? JSON.stringify(body) : null;

        // Build thresholds
        const thresholdsConfig = {
            http_req_duration: [`p(95)<${thresholds?.responseTime?.p95 || 500}`],
            http_req_failed: [`rate<${thresholds?.errorRate || 0.1}`],
        };

        const script = `
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// Custom metrics
const requestCounter = new Counter('custom_requests_total');
const errorRate = new Rate('custom_errors');
const responseTrend = new Trend('custom_response_time');

// Test configuration
export const options = {
  stages: ${JSON.stringify(stagesConfig, null, 2)},
  thresholds: ${JSON.stringify(thresholdsConfig, null, 2)},
  tags: {
    testName: '${name}',
    testId: '${test._id || 'unknown'}',
  },
  // Prometheus Remote Write output
  // Uncomment if using k6's built-in Prometheus integration
  // ext: {
  //   loadimpact: {
  //     projectID: 12345,
  //     name: '${name}',
  //   },
  // },
};

// Headers configuration
const headers = ${headersStr};

// Main test function
export default function() {
  const url = '${targetUrl}';
  
  ${method === 'GET' ? `
  const response = http.get(url, { headers });
  ` : `
  const payload = ${bodyStr || '{}'};
  const response = http.${method.toLowerCase()}(url, JSON.stringify(payload), { headers });
  `}
  
  // Record custom metrics
  requestCounter.add(1);
  responseTrend.add(response.timings.duration);
  
  // Check response
  const checkResult = check(response, {
    'status is 200': (r) => r.status === 200,
    'status is success (2xx)': (r) => r.status >= 200 && r.status < 300,
    'response time < 500ms': (r) => r.timings.duration < 500,
    'response time < 1000ms': (r) => r.timings.duration < 1000,
    'response body is not empty': (r) => r.body && r.body.length > 0,
  });
  
  if (!checkResult) {
    errorRate.add(1);
  } else {
    errorRate.add(0);
  }
  
  // Think time between requests
  sleep(Math.random() * 2 + 0.5);
}

// Setup function - runs once before test
export function setup() {
  console.log('Starting load test: ${name}');
  console.log('Target URL: ${targetUrl}');
  return { startTime: new Date().toISOString() };
}

// Teardown function - runs once after test
export function teardown(data) {
  console.log('Load test completed');
  console.log('Started at:', data.startTime);
  console.log('Ended at:', new Date().toISOString());
}

// Handle summary output
export function handleSummary(data) {
  const summary = {
    metrics: data.metrics,
    thresholds: data.thresholds,
    root_group: data.root_group,
  };
  
  return {
    'stdout': JSON.stringify(summary, null, 2),
    './summary.json': JSON.stringify(summary, null, 2),
  };
}
`;

        return script.trim();
    }

    /**
     * Save a k6 script to file
     * @param {string} scriptContent - Script content
     * @param {string} testId - Test ID for filename
     * @returns {string} Path to saved script file
     */
    async saveScript(scriptContent, testId) {
        const filename = `test_${testId}_${Date.now()}.js`;
        const filepath = path.join(this.scriptsPath, filename);

        // Ensure directory exists
        await fs.mkdir(this.scriptsPath, { recursive: true });

        await fs.writeFile(filepath, scriptContent, 'utf8');
        logger.info(`k6 script saved to: ${filepath}`);

        return filepath;
    }

    /**
     * Execute a k6 test
     * @param {string} scriptPath - Path to k6 script
     * @param {Object} options - Execution options
     * @returns {Promise} Test execution result
     */
    async executeTest(scriptPath, options = {}) {
        const runId = uuidv4();
        const outputPath = path.join(this.scriptsPath, `output_${runId}.json`);

        return new Promise((resolve, reject) => {
            const args = [
                'run',
                scriptPath,
                '--out', `json=${outputPath}`,
            ];

            // Add Prometheus Remote Write if configured
            if (k6Config.prometheusOutput?.enabled) {
                args.push('--out', `experimental-prometheus-rw=${k6Config.prometheusOutput.pushGatewayUrl}/api/v1/write`);
            }

            // Add VUs and duration if specified
            if (options.vus) {
                args.push('--vus', options.vus.toString());
            }
            if (options.duration) {
                args.push('--duration', `${options.duration}s`);
            }

            logger.info(`Executing k6 test: ${k6Config.binaryPath} ${args.join(' ')}`);

            const process = spawn(k6Config.binaryPath, args, {
                cwd: this.scriptsPath,
                shell: true,
            });

            this.activeProcesses.set(runId, process);

            let stdout = '';
            let stderr = '';

            process.stdout.on('data', (data) => {
                stdout += data.toString();
                logger.debug(`k6 stdout: ${data}`);
            });

            process.stderr.on('data', (data) => {
                stderr += data.toString();
                logger.warn(`k6 stderr: ${data}`);
            });

            process.on('close', async (code) => {
                this.activeProcesses.delete(runId);

                let result = null;
                try {
                    const outputContent = await fs.readFile(outputPath, 'utf8');
                    // Parse JSON lines output
                    const lines = outputContent.trim().split('\n');
                    result = lines.map(line => {
                        try {
                            return JSON.parse(line);
                        } catch {
                            return null;
                        }
                    }).filter(Boolean);
                } catch (err) {
                    logger.warn(`Could not read k6 output file: ${err.message}`);
                }

                // k6 exit codes:
                // 0 = success
                // 1 = thresholds failed (but test completed!)
                // >1 = actual error (script error, etc.)

                if (code <= 1) {
                    // Test completed (code 0 = all passed, code 1 = threshold failed)
                    resolve({
                        runId,
                        success: code === 0,
                        thresholdsPassed: code === 0,
                        exitCode: code,
                        stdout,
                        stderr,
                        outputPath,
                        result,
                    });
                } else {
                    // Actual error (code >= 2)
                    reject({
                        runId,
                        success: false,
                        exitCode: code,
                        stdout,
                        stderr,
                        error: `k6 exited with code ${code}`,
                    });
                }
            });

            process.on('error', (error) => {
                this.activeProcesses.delete(runId);
                reject({
                    runId,
                    success: false,
                    error: error.message,
                });
            });
        });
    }

    /**
     * Stop a running k6 test
     * @param {string} runId - Run ID to stop
     */
    stopTest(runId) {
        const process = this.activeProcesses.get(runId);
        if (process) {
            process.kill('SIGTERM');
            this.activeProcesses.delete(runId);
            logger.info(`k6 test ${runId} stopped`);
            return true;
        }
        return false;
    }

    /**
     * Parse k6 JSON output to structured metrics
     * @param {Array} jsonOutput - k6 JSON output lines
     * @returns {Object} Structured metrics
     */
    parseMetrics(jsonOutput) {
        const metrics = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            responseTime: {
                values: [],
                min: Infinity,
                max: 0,
                avg: 0,
            },
            errors: [],
        };

        for (const item of jsonOutput) {
            if (item.type === 'Point') {
                const metricName = item.metric;
                const value = item.data?.value;

                if (metricName === 'http_reqs') {
                    metrics.totalRequests++;
                }
                if (metricName === 'http_req_failed' && value === 1) {
                    metrics.failedRequests++;
                }
                if (metricName === 'http_req_duration') {
                    metrics.responseTime.values.push(value);
                    metrics.responseTime.min = Math.min(metrics.responseTime.min, value);
                    metrics.responseTime.max = Math.max(metrics.responseTime.max, value);
                }
            }
        }

        metrics.successfulRequests = metrics.totalRequests - metrics.failedRequests;

        if (metrics.responseTime.values.length > 0) {
            metrics.responseTime.avg =
                metrics.responseTime.values.reduce((a, b) => a + b, 0) /
                metrics.responseTime.values.length;
        }

        return metrics;
    }

    /**
     * Get list of available test scenario templates
     * @returns {Object} Available scenarios
     */
    getScenarios() {
        return k6Config.scenarios;
    }

    /**
     * Check if k6 is installed and accessible
     * @returns {Promise<boolean>}
     */
    async checkInstallation() {
        return new Promise((resolve) => {
            const process = spawn(k6Config.binaryPath, ['version'], { shell: true });

            process.on('close', (code) => {
                resolve(code === 0);
            });

            process.on('error', () => {
                resolve(false);
            });
        });
    }
}

module.exports = new K6Service();
