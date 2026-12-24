const { Test, TestRun } = require('../models');
const logger = require('../utils/logger');

/**
 * Report Controller
 * Handles report generation and export
 */
class ReportController {
    /**
     * Generate a report for a test run
     * GET /api/reports/:runId
     */
    async generateReport(req, res) {
        try {
            const { runId } = req.params;
            const { format = 'json' } = req.query;

            const testRun = await TestRun.findById(runId)
                .populate('test', 'name description targetUrl config engine type')
                .select('+logs');

            if (!testRun) {
                return res.status(404).json({
                    success: false,
                    error: 'Test run not found',
                });
            }

            const report = this.buildReport(testRun);

            if (format === 'html') {
                res.setHeader('Content-Type', 'text/html');
                res.send(this.generateHtmlReport(report));
            } else if (format === 'csv') {
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename=report_${runId}.csv`);
                res.send(this.generateCsvReport(report));
            } else {
                res.json({
                    success: true,
                    data: report,
                });
            }
        } catch (error) {
            logger.error(`Generate report failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Build report data structure
     * @private
     */
    buildReport(testRun) {
        const test = testRun.test;
        const duration = testRun.duration ? testRun.duration / 1000 : 0;

        return {
            reportId: `RPT-${testRun._id.toString().slice(-8).toUpperCase()}`,
            generatedAt: new Date().toISOString(),

            testInfo: {
                id: test._id,
                name: test.name,
                description: test.description,
                targetUrl: test.targetUrl,
                engine: test.engine,
                type: test.type,
            },

            runInfo: {
                id: testRun._id,
                runNumber: testRun.runNumber,
                status: testRun.status,
                startedAt: testRun.startedAt,
                completedAt: testRun.completedAt,
                duration: `${Math.round(duration)}s`,
                triggeredBy: testRun.triggeredBy,
            },

            configuration: {
                virtualUsers: testRun.configSnapshot?.virtualUsers || test.config?.virtualUsers,
                duration: testRun.configSnapshot?.duration || test.config?.duration,
                rampUp: test.config?.rampUp,
            },

            summary: {
                totalRequests: testRun.summary?.totalRequests || 0,
                successfulRequests: testRun.summary?.successfulRequests || 0,
                failedRequests: testRun.summary?.failedRequests || 0,
                successRate: testRun.summary?.totalRequests
                    ? ((testRun.summary.successfulRequests / testRun.summary.totalRequests) * 100).toFixed(2) + '%'
                    : '0%',
                errorRate: testRun.summary?.errorRate
                    ? (testRun.summary.errorRate * 100).toFixed(2) + '%'
                    : '0%',
                requestsPerSecond: testRun.summary?.requestsPerSecond ||
                    (testRun.summary?.totalRequests && duration ? (testRun.summary.totalRequests / duration).toFixed(2) : 0),
            },

            responseTime: {
                min: this.formatMs(testRun.summary?.responseTime?.min),
                max: this.formatMs(testRun.summary?.responseTime?.max),
                avg: this.formatMs(testRun.summary?.responseTime?.avg),
                median: this.formatMs(testRun.summary?.responseTime?.median),
                p90: this.formatMs(testRun.summary?.responseTime?.p90),
                p95: this.formatMs(testRun.summary?.responseTime?.p95),
                p99: this.formatMs(testRun.summary?.responseTime?.p99),
            },

            thresholds: {
                passed: testRun.thresholds?.passed ?? true,
                results: testRun.thresholds?.results || [],
            },

            errors: testRun.summary?.errors || [],

            dataTransfer: {
                received: this.formatBytes(testRun.summary?.dataReceived),
                sent: this.formatBytes(testRun.summary?.dataSent),
            },
        };
    }

    /**
     * Format milliseconds
     * @private
     */
    formatMs(value) {
        if (value == null) return 'N/A';
        return `${Math.round(value)}ms`;
    }

    /**
     * Format bytes to human readable
     * @private
     */
    formatBytes(bytes) {
        if (bytes == null) return 'N/A';
        const units = ['B', 'KB', 'MB', 'GB'];
        let unitIndex = 0;
        let value = bytes;

        while (value >= 1024 && unitIndex < units.length - 1) {
            value /= 1024;
            unitIndex++;
        }

        return `${value.toFixed(2)} ${units[unitIndex]}`;
    }

    /**
     * Generate HTML report
     * @private
     */
    generateHtmlReport(report) {
        return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Load Test Report - ${report.testInfo.name}</title>
  <style>
    :root {
      --primary: #6366f1;
      --success: #10b981;
      --warning: #f59e0b;
      --danger: #ef4444;
      --dark: #1f2937;
      --light: #f3f4f6;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
      background: var(--light); 
      color: var(--dark);
      line-height: 1.6;
    }
    .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
    .header { 
      background: linear-gradient(135deg, var(--primary), #8b5cf6);
      color: white; 
      padding: 2rem; 
      border-radius: 1rem;
      margin-bottom: 2rem;
    }
    .header h1 { font-size: 2rem; margin-bottom: 0.5rem; }
    .header p { opacity: 0.9; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.5rem; }
    .card { 
      background: white; 
      border-radius: 0.75rem; 
      padding: 1.5rem; 
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .card h3 { 
      color: var(--primary); 
      margin-bottom: 1rem;
      font-size: 1.1rem;
      border-bottom: 2px solid var(--light);
      padding-bottom: 0.5rem;
    }
    .stat { display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid var(--light); }
    .stat:last-child { border-bottom: none; }
    .stat-label { color: #6b7280; }
    .stat-value { font-weight: 600; }
    .status-passed { color: var(--success); }
    .status-failed { color: var(--danger); }
    .badge { 
      display: inline-block; 
      padding: 0.25rem 0.75rem; 
      border-radius: 9999px; 
      font-size: 0.875rem;
      font-weight: 500;
    }
    .badge-success { background: #d1fae5; color: #065f46; }
    .badge-danger { background: #fee2e2; color: #991b1b; }
    .badge-info { background: #dbeafe; color: #1e40af; }
    table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
    th, td { padding: 0.75rem; text-align: left; border-bottom: 1px solid var(--light); }
    th { background: var(--light); font-weight: 600; }
    .footer { text-align: center; margin-top: 2rem; color: #6b7280; font-size: 0.875rem; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📊 ${report.testInfo.name}</h1>
      <p>Load Test Report • Generated: ${new Date(report.generatedAt).toLocaleString()}</p>
    </div>

    <div class="grid">
      <div class="card">
        <h3>🎯 Test Information</h3>
        <div class="stat"><span class="stat-label">Target URL</span><span class="stat-value">${report.testInfo.targetUrl}</span></div>
        <div class="stat"><span class="stat-label">Engine</span><span class="stat-value">${report.testInfo.engine.toUpperCase()}</span></div>
        <div class="stat"><span class="stat-label">Type</span><span class="stat-value">${report.testInfo.type}</span></div>
        <div class="stat"><span class="stat-label">Duration</span><span class="stat-value">${report.runInfo.duration}</span></div>
        <div class="stat"><span class="stat-label">Status</span><span class="stat-value"><span class="badge ${report.runInfo.status === 'completed' ? 'badge-success' : 'badge-danger'}">${report.runInfo.status}</span></span></div>
      </div>

      <div class="card">
        <h3>📈 Summary</h3>
        <div class="stat"><span class="stat-label">Total Requests</span><span class="stat-value">${report.summary.totalRequests.toLocaleString()}</span></div>
        <div class="stat"><span class="stat-label">Successful</span><span class="stat-value status-passed">${report.summary.successfulRequests.toLocaleString()}</span></div>
        <div class="stat"><span class="stat-label">Failed</span><span class="stat-value status-failed">${report.summary.failedRequests.toLocaleString()}</span></div>
        <div class="stat"><span class="stat-label">Success Rate</span><span class="stat-value">${report.summary.successRate}</span></div>
        <div class="stat"><span class="stat-label">Requests/sec</span><span class="stat-value">${report.summary.requestsPerSecond}</span></div>
      </div>

      <div class="card">
        <h3>⏱️ Response Time</h3>
        <div class="stat"><span class="stat-label">Min</span><span class="stat-value">${report.responseTime.min}</span></div>
        <div class="stat"><span class="stat-label">Max</span><span class="stat-value">${report.responseTime.max}</span></div>
        <div class="stat"><span class="stat-label">Average</span><span class="stat-value">${report.responseTime.avg}</span></div>
        <div class="stat"><span class="stat-label">P95</span><span class="stat-value">${report.responseTime.p95}</span></div>
        <div class="stat"><span class="stat-label">P99</span><span class="stat-value">${report.responseTime.p99}</span></div>
      </div>

      <div class="card">
        <h3>⚙️ Configuration</h3>
        <div class="stat"><span class="stat-label">Virtual Users</span><span class="stat-value">${report.configuration.virtualUsers}</span></div>
        <div class="stat"><span class="stat-label">Duration</span><span class="stat-value">${report.configuration.duration}s</span></div>
        <div class="stat"><span class="stat-label">Ramp Up</span><span class="stat-value">${report.configuration.rampUp}s</span></div>
        <div class="stat"><span class="stat-label">Data Received</span><span class="stat-value">${report.dataTransfer.received}</span></div>
        <div class="stat"><span class="stat-label">Data Sent</span><span class="stat-value">${report.dataTransfer.sent}</span></div>
      </div>
    </div>

    <div class="card" style="margin-top: 1.5rem;">
      <h3>✅ Thresholds</h3>
      <p>Overall: <span class="badge ${report.thresholds.passed ? 'badge-success' : 'badge-danger'}">${report.thresholds.passed ? 'PASSED' : 'FAILED'}</span></p>
      ${report.thresholds.results.length > 0 ? `
      <table>
        <thead><tr><th>Metric</th><th>Value</th><th>Threshold</th><th>Status</th></tr></thead>
        <tbody>
          ${report.thresholds.results.map(t => `
          <tr>
            <td>${t.name}</td>
            <td>${t.value}</td>
            <td>${t.threshold}</td>
            <td><span class="badge ${t.passed ? 'badge-success' : 'badge-danger'}">${t.passed ? 'Pass' : 'Fail'}</span></td>
          </tr>
          `).join('')}
        </tbody>
      </table>
      ` : '<p style="color: #6b7280; margin-top: 0.5rem;">No threshold results available</p>'}
    </div>

    <div class="footer">
      <p>Report ID: ${report.reportId} | Load Testing Framework</p>
    </div>
  </div>
</body>
</html>
    `;
    }

    /**
     * Generate CSV report
     * @private
     */
    generateCsvReport(report) {
        const rows = [
            ['Report ID', report.reportId],
            ['Generated At', report.generatedAt],
            [''],
            ['Test Name', report.testInfo.name],
            ['Target URL', report.testInfo.targetUrl],
            ['Engine', report.testInfo.engine],
            ['Type', report.testInfo.type],
            [''],
            ['Run Status', report.runInfo.status],
            ['Duration', report.runInfo.duration],
            ['Started At', report.runInfo.startedAt],
            ['Completed At', report.runInfo.completedAt],
            [''],
            ['Total Requests', report.summary.totalRequests],
            ['Successful Requests', report.summary.successfulRequests],
            ['Failed Requests', report.summary.failedRequests],
            ['Success Rate', report.summary.successRate],
            ['Requests/sec', report.summary.requestsPerSecond],
            [''],
            ['Response Time Min', report.responseTime.min],
            ['Response Time Max', report.responseTime.max],
            ['Response Time Avg', report.responseTime.avg],
            ['Response Time P95', report.responseTime.p95],
            ['Response Time P99', report.responseTime.p99],
        ];

        return rows.map(row => row.join(',')).join('\n');
    }

    /**
     * Get comparison report between two test runs
     * GET /api/reports/compare
     */
    async compareRuns(req, res) {
        try {
            const { runId1, runId2 } = req.query;

            if (!runId1 || !runId2) {
                return res.status(400).json({
                    success: false,
                    error: 'Both runId1 and runId2 are required',
                });
            }

            const [run1, run2] = await Promise.all([
                TestRun.findById(runId1).populate('test', 'name'),
                TestRun.findById(runId2).populate('test', 'name'),
            ]);

            if (!run1 || !run2) {
                return res.status(404).json({
                    success: false,
                    error: 'One or both test runs not found',
                });
            }

            const comparison = {
                run1: this.buildReport(run1),
                run2: this.buildReport(run2),
                differences: this.calculateDifferences(run1, run2),
            };

            res.json({
                success: true,
                data: comparison,
            });
        } catch (error) {
            logger.error(`Compare runs failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Calculate differences between two runs
     * @private
     */
    calculateDifferences(run1, run2) {
        const percentChange = (v1, v2) => {
            if (!v1 || v1 === 0) return 0;
            return ((v2 - v1) / v1 * 100).toFixed(2);
        };

        return {
            totalRequests: {
                run1: run1.summary?.totalRequests || 0,
                run2: run2.summary?.totalRequests || 0,
                change: percentChange(run1.summary?.totalRequests, run2.summary?.totalRequests) + '%',
            },
            successRate: {
                run1: run1.summary?.successfulRequests / (run1.summary?.totalRequests || 1),
                run2: run2.summary?.successfulRequests / (run2.summary?.totalRequests || 1),
            },
            avgResponseTime: {
                run1: run1.summary?.responseTime?.avg || 0,
                run2: run2.summary?.responseTime?.avg || 0,
                change: percentChange(run1.summary?.responseTime?.avg, run2.summary?.responseTime?.avg) + '%',
            },
            errorRate: {
                run1: run1.summary?.errorRate || 0,
                run2: run2.summary?.errorRate || 0,
            },
        };
    }

    /**
     * Get historical trends for a test
     * GET /api/reports/trends/:testId
     */
    async getTrends(req, res) {
        try {
            const { testId } = req.params;
            const { limit = 20 } = req.query;

            const runs = await TestRun.find({
                test: testId,
                status: 'completed',
            })
                .sort({ createdAt: -1 })
                .limit(parseInt(limit))
                .select('runNumber summary createdAt duration');

            const trends = {
                runs: runs.reverse().map(run => ({
                    runNumber: run.runNumber,
                    date: run.createdAt,
                    totalRequests: run.summary?.totalRequests || 0,
                    avgResponseTime: run.summary?.responseTime?.avg || 0,
                    p95ResponseTime: run.summary?.responseTime?.p95 || 0,
                    errorRate: run.summary?.errorRate || 0,
                    duration: run.duration,
                })),
            };

            res.json({
                success: true,
                data: trends,
            });
        } catch (error) {
            logger.error(`Get trends failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }
}

module.exports = new ReportController();
