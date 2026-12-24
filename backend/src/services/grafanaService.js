const axios = require('axios');
const logger = require('../utils/logger');

/**
 * Grafana Service
 * Manages Grafana dashboards and data sources
 */
class GrafanaService {
    constructor() {
        this.baseUrl = process.env.GRAFANA_URL || 'http://localhost:3001';
        this.apiKey = process.env.GRAFANA_API_KEY;

        this.client = axios.create({
            baseURL: `${this.baseUrl}/api`,
            timeout: 30000,
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json',
            },
        });
    }

    /**
     * Create or update a dashboard
     * @param {Object} dashboard - Dashboard JSON configuration
     * @param {string} folderId - Optional folder ID
     * @returns {Promise<Object>} Created/updated dashboard info
     */
    async createDashboard(dashboard, folderId = null) {
        try {
            const payload = {
                dashboard: {
                    ...dashboard,
                    id: null, // null for new dashboard
                },
                folderId,
                overwrite: true,
            };

            const response = await this.client.post('/dashboards/db', payload);
            logger.info(`Dashboard created/updated: ${response.data.uid}`);
            return response.data;
        } catch (error) {
            logger.error(`Failed to create dashboard: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get dashboard by UID
     * @param {string} uid - Dashboard UID
     * @returns {Promise<Object>} Dashboard configuration
     */
    async getDashboard(uid) {
        try {
            const response = await this.client.get(`/dashboards/uid/${uid}`);
            return response.data;
        } catch (error) {
            logger.error(`Failed to get dashboard: ${error.message}`);
            throw error;
        }
    }

    /**
     * Create a load testing dashboard for a specific test
     * @param {Object} test - Test configuration
     * @returns {Promise<Object>} Created dashboard info
     */
    async createTestDashboard(test) {
        const dashboard = this.generateLoadTestDashboard(test);
        return this.createDashboard(dashboard);
    }

    /**
     * Generate a load testing dashboard configuration
     * @param {Object} test - Test configuration
     * @returns {Object} Dashboard JSON
     */
    generateLoadTestDashboard(test) {
        const testName = test.name;

        return {
            title: `Load Test: ${testName}`,
            tags: ['load-testing', 'k6', test.engine],
            timezone: 'browser',
            refresh: '5s',
            time: {
                from: 'now-1h',
                to: 'now',
            },
            templating: {
                list: [
                    {
                        name: 'testName',
                        type: 'constant',
                        current: {
                            value: testName,
                            text: testName,
                        },
                    },
                ],
            },
            panels: [
                // Row 1: Overview
                {
                    id: 1,
                    type: 'stat',
                    title: 'Active VUs',
                    gridPos: { h: 4, w: 6, x: 0, y: 0 },
                    targets: [
                        {
                            expr: `k6_vus{testName="${testName}"}`,
                            legendFormat: 'VUs',
                        },
                    ],
                    options: {
                        colorMode: 'value',
                        graphMode: 'area',
                    },
                },
                {
                    id: 2,
                    type: 'stat',
                    title: 'Requests/sec',
                    gridPos: { h: 4, w: 6, x: 6, y: 0 },
                    targets: [
                        {
                            expr: `rate(k6_http_reqs_total{testName="${testName}"}[1m])`,
                            legendFormat: 'RPS',
                        },
                    ],
                },
                {
                    id: 3,
                    type: 'stat',
                    title: 'Avg Response Time',
                    gridPos: { h: 4, w: 6, x: 12, y: 0 },
                    targets: [
                        {
                            expr: `avg(k6_http_req_duration_seconds{testName="${testName}"}) * 1000`,
                            legendFormat: 'ms',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'ms',
                        },
                    },
                },
                {
                    id: 4,
                    type: 'stat',
                    title: 'Error Rate',
                    gridPos: { h: 4, w: 6, x: 18, y: 0 },
                    targets: [
                        {
                            expr: `rate(k6_http_req_failed_total{testName="${testName}"}[1m]) / rate(k6_http_reqs_total{testName="${testName}"}[1m]) * 100`,
                            legendFormat: '%',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'percent',
                            thresholds: {
                                mode: 'absolute',
                                steps: [
                                    { color: 'green', value: null },
                                    { color: 'yellow', value: 1 },
                                    { color: 'red', value: 5 },
                                ],
                            },
                        },
                    },
                },

                // Row 2: Response Time Charts
                {
                    id: 5,
                    type: 'timeseries',
                    title: 'Response Time Distribution',
                    gridPos: { h: 8, w: 12, x: 0, y: 4 },
                    targets: [
                        {
                            expr: `histogram_quantile(0.5, rate(k6_http_req_duration_seconds_bucket{testName="${testName}"}[1m])) * 1000`,
                            legendFormat: 'p50',
                        },
                        {
                            expr: `histogram_quantile(0.9, rate(k6_http_req_duration_seconds_bucket{testName="${testName}"}[1m])) * 1000`,
                            legendFormat: 'p90',
                        },
                        {
                            expr: `histogram_quantile(0.95, rate(k6_http_req_duration_seconds_bucket{testName="${testName}"}[1m])) * 1000`,
                            legendFormat: 'p95',
                        },
                        {
                            expr: `histogram_quantile(0.99, rate(k6_http_req_duration_seconds_bucket{testName="${testName}"}[1m])) * 1000`,
                            legendFormat: 'p99',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'ms',
                        },
                    },
                },
                {
                    id: 6,
                    type: 'timeseries',
                    title: 'Throughput',
                    gridPos: { h: 8, w: 12, x: 12, y: 4 },
                    targets: [
                        {
                            expr: `rate(k6_http_reqs_total{testName="${testName}"}[1m])`,
                            legendFormat: 'Requests/sec',
                        },
                        {
                            expr: `rate(k6_iterations_total{testName="${testName}"}[1m])`,
                            legendFormat: 'Iterations/sec',
                        },
                    ],
                },

                // Row 3: VUs and Data Transfer
                {
                    id: 7,
                    type: 'timeseries',
                    title: 'Virtual Users',
                    gridPos: { h: 8, w: 12, x: 0, y: 12 },
                    targets: [
                        {
                            expr: `k6_vus{testName="${testName}"}`,
                            legendFormat: 'Current VUs',
                        },
                        {
                            expr: `k6_vus_max{testName="${testName}"}`,
                            legendFormat: 'Max VUs',
                        },
                    ],
                },
                {
                    id: 8,
                    type: 'timeseries',
                    title: 'Data Transfer',
                    gridPos: { h: 8, w: 12, x: 12, y: 12 },
                    targets: [
                        {
                            expr: `rate(k6_data_received_total{testName="${testName}"}[1m])`,
                            legendFormat: 'Received',
                        },
                        {
                            expr: `rate(k6_data_sent_total{testName="${testName}"}[1m])`,
                            legendFormat: 'Sent',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'Bps',
                        },
                    },
                },

                // Row 4: System Metrics
                {
                    id: 9,
                    type: 'timeseries',
                    title: 'System CPU Usage',
                    gridPos: { h: 6, w: 8, x: 0, y: 20 },
                    targets: [
                        {
                            expr: '100 - (avg(irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
                            legendFormat: 'CPU %',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'percent',
                            max: 100,
                        },
                    },
                },
                {
                    id: 10,
                    type: 'timeseries',
                    title: 'System Memory Usage',
                    gridPos: { h: 6, w: 8, x: 8, y: 20 },
                    targets: [
                        {
                            expr: '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100',
                            legendFormat: 'Memory %',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'percent',
                            max: 100,
                        },
                    },
                },
                {
                    id: 11,
                    type: 'timeseries',
                    title: 'Network I/O',
                    gridPos: { h: 6, w: 8, x: 16, y: 20 },
                    targets: [
                        {
                            expr: 'rate(node_network_receive_bytes_total{device!="lo"}[5m])',
                            legendFormat: 'Receive',
                        },
                        {
                            expr: 'rate(node_network_transmit_bytes_total{device!="lo"}[5m])',
                            legendFormat: 'Transmit',
                        },
                    ],
                    fieldConfig: {
                        defaults: {
                            unit: 'Bps',
                        },
                    },
                },
            ],
            schemaVersion: 38,
            version: 1,
        };
    }

    /**
     * Create a data source
     * @param {Object} dataSource - Data source configuration
     * @returns {Promise<Object>} Created data source info
     */
    async createDataSource(dataSource) {
        try {
            const response = await this.client.post('/datasources', dataSource);
            logger.info(`Data source created: ${response.data.name}`);
            return response.data;
        } catch (error) {
            if (error.response?.status === 409) {
                logger.info('Data source already exists');
                return { message: 'Data source already exists' };
            }
            logger.error(`Failed to create data source: ${error.message}`);
            throw error;
        }
    }

    /**
     * Setup Prometheus data source
     * @returns {Promise<Object>} Data source info
     */
    async setupPrometheusDataSource() {
        return this.createDataSource({
            name: 'Prometheus',
            type: 'prometheus',
            url: process.env.PROMETHEUS_URL || 'http://prometheus:9090',
            access: 'proxy',
            isDefault: true,
        });
    }

    /**
     * Get all dashboards
     * @returns {Promise<Array>} List of dashboards
     */
    async getAllDashboards() {
        try {
            const response = await this.client.get('/search?type=dash-db');
            return response.data;
        } catch (error) {
            logger.error(`Failed to get dashboards: ${error.message}`);
            throw error;
        }
    }

    /**
     * Delete a dashboard
     * @param {string} uid - Dashboard UID
     * @returns {Promise<void>}
     */
    async deleteDashboard(uid) {
        try {
            await this.client.delete(`/dashboards/uid/${uid}`);
            logger.info(`Dashboard deleted: ${uid}`);
        } catch (error) {
            logger.error(`Failed to delete dashboard: ${error.message}`);
            throw error;
        }
    }

    /**
     * Check Grafana connectivity
     * @returns {Promise<boolean>}
     */
    async checkHealth() {
        try {
            const response = await this.client.get('/health');
            return response.data.database === 'ok';
        } catch (error) {
            return false;
        }
    }

    /**
     * Get dashboard URL for embedding
     * @param {string} uid - Dashboard UID
     * @returns {string} Dashboard URL
     */
    getDashboardUrl(uid) {
        return `${this.baseUrl}/d/${uid}`;
    }
}

module.exports = new GrafanaService();
