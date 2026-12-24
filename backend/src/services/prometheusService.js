const axios = require('axios');
const logger = require('../utils/logger');

/**
 * Prometheus Service
 * Queries Prometheus API for metrics data
 */
class PrometheusService {
    constructor() {
        this.baseUrl = process.env.PROMETHEUS_URL || 'http://localhost:9090';
        this.client = axios.create({
            baseURL: this.baseUrl,
            timeout: 30000,
        });
    }

    /**
     * Execute an instant query
     * @param {string} query - PromQL query string
     * @param {Date} time - Optional evaluation time
     * @returns {Promise<Object>} Query result
     */
    async query(query, time = null) {
        try {
            const params = { query };
            if (time) {
                params.time = time.toISOString();
            }

            const response = await this.client.get('/api/v1/query', { params });

            if (response.data.status !== 'success') {
                throw new Error(response.data.error || 'Query failed');
            }

            return response.data.data;
        } catch (error) {
            logger.error(`Prometheus query failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Execute a range query
     * @param {string} query - PromQL query string
     * @param {Date} start - Start time
     * @param {Date} end - End time
     * @param {string} step - Query resolution step (e.g., '15s', '1m')
     * @returns {Promise<Object>} Query result
     */
    async queryRange(query, start, end, step = '15s') {
        try {
            const response = await this.client.get('/api/v1/query_range', {
                params: {
                    query,
                    start: start.toISOString(),
                    end: end.toISOString(),
                    step,
                },
            });

            if (response.data.status !== 'success') {
                throw new Error(response.data.error || 'Range query failed');
            }

            return response.data.data;
        } catch (error) {
            logger.error(`Prometheus range query failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get load test metrics for a specific test run
     * @param {string} testName - Name of the test
     * @param {Date} startTime - Start time of the test
     * @param {Date} endTime - End time of the test
     * @returns {Promise<Object>} Aggregated metrics
     */
    async getTestMetrics(testName, startTime, endTime) {
        const metrics = {};

        // k6 metrics queries
        const queries = {
            requestRate: `rate(k6_http_reqs_total{testName="${testName}"}[1m])`,
            requestDuration: `k6_http_req_duration_seconds{testName="${testName}"}`,
            requestDurationP95: `histogram_quantile(0.95, rate(k6_http_req_duration_seconds_bucket{testName="${testName}"}[1m]))`,
            requestDurationP99: `histogram_quantile(0.99, rate(k6_http_req_duration_seconds_bucket{testName="${testName}"}[1m]))`,
            vus: `k6_vus{testName="${testName}"}`,
            errorRate: `rate(k6_http_req_failed_total{testName="${testName}"}[1m])`,
            dataReceived: `rate(k6_data_received_total{testName="${testName}"}[1m])`,
            dataSent: `rate(k6_data_sent_total{testName="${testName}"}[1m])`,
            iterations: `rate(k6_iterations_total{testName="${testName}"}[1m])`,
        };

        for (const [metricName, query] of Object.entries(queries)) {
            try {
                const result = await this.queryRange(query, startTime, endTime, '15s');
                metrics[metricName] = result.result;
            } catch (error) {
                logger.warn(`Failed to get metric ${metricName}: ${error.message}`);
                metrics[metricName] = [];
            }
        }

        return metrics;
    }

    /**
     * Get Node Exporter metrics for infrastructure monitoring
     * @param {Date} startTime - Start time
     * @param {Date} endTime - End time
     * @returns {Promise<Object>} Infrastructure metrics
     */
    async getInfraMetrics(startTime, endTime) {
        const metrics = {};

        const queries = {
            cpuUsage: '100 - (avg(irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
            memoryUsage: '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100',
            diskUsage: '100 - ((node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100)',
            networkReceive: 'rate(node_network_receive_bytes_total{device!="lo"}[5m])',
            networkTransmit: 'rate(node_network_transmit_bytes_total{device!="lo"}[5m])',
            loadAverage: 'node_load1',
        };

        for (const [metricName, query] of Object.entries(queries)) {
            try {
                const result = await this.queryRange(query, startTime, endTime, '30s');
                metrics[metricName] = result.result;
            } catch (error) {
                logger.warn(`Failed to get infra metric ${metricName}: ${error.message}`);
                metrics[metricName] = [];
            }
        }

        return metrics;
    }

    /**
     * Get current system health
     * @returns {Promise<Object>} Current health metrics
     */
    async getCurrentHealth() {
        try {
            const [cpu, memory, disk] = await Promise.all([
                this.query('100 - (avg(irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)'),
                this.query('(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100'),
                this.query('100 - ((node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100)'),
            ]);

            return {
                cpu: cpu.result[0]?.value[1] || 0,
                memory: memory.result[0]?.value[1] || 0,
                disk: disk.result[0]?.value[1] || 0,
                timestamp: new Date(),
            };
        } catch (error) {
            logger.error(`Failed to get current health: ${error.message}`);
            return null;
        }
    }

    /**
     * Get list of all available metrics
     * @returns {Promise<Array>} List of metric names
     */
    async getAllMetricNames() {
        try {
            const response = await this.client.get('/api/v1/label/__name__/values');
            return response.data.data;
        } catch (error) {
            logger.error(`Failed to get metric names: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get targets and their health status
     * @returns {Promise<Object>} Targets information
     */
    async getTargets() {
        try {
            const response = await this.client.get('/api/v1/targets');
            return response.data.data;
        } catch (error) {
            logger.error(`Failed to get targets: ${error.message}`);
            throw error;
        }
    }

    /**
     * Check Prometheus connectivity
     * @returns {Promise<boolean>}
     */
    async checkHealth() {
        try {
            const response = await this.client.get('/-/healthy');
            return response.status === 200;
        } catch (error) {
            return false;
        }
    }
}

module.exports = new PrometheusService();
