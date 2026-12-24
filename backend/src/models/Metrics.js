const mongoose = require('mongoose');

/**
 * Metrics Model
 * Stores time-series performance metrics from test runs
 */
const MetricsSchema = new mongoose.Schema(
    {
        testRun: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'TestRun',
            required: true,
        },
        test: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Test',
            required: true,
        },
        timestamp: {
            type: Date,
            required: true,
            default: Date.now,
        },
        // Metric type identifier
        metricType: {
            type: String,
            enum: [
                'http_req_duration',
                'http_req_waiting',
                'http_req_connecting',
                'http_req_tls_handshaking',
                'http_req_sending',
                'http_req_receiving',
                'http_req_blocked',
                'http_reqs',
                'http_req_failed',
                'vus',
                'vus_max',
                'data_received',
                'data_sent',
                'iterations',
                'iteration_duration',
                'checks',
                'custom',
            ],
            required: true,
        },
        // Metric value
        value: {
            type: Number,
            required: true,
        },
        // Statistical aggregations
        aggregations: {
            min: Number,
            max: Number,
            avg: Number,
            med: Number,
            p90: Number,
            p95: Number,
            p99: Number,
            count: Number,
            rate: Number,
        },
        // Labels/tags for the metric
        labels: {
            endpoint: String,
            method: String,
            status: String,
            name: String,
            scenario: String,
            group: String,
        },
        // Source of the metric
        source: {
            type: String,
            enum: ['k6', 'jmeter', 'prometheus', 'node_exporter', 'custom'],
            required: true,
        },
    },
    {
        timestamps: true,
        timeseries: {
            timeField: 'timestamp',
            metaField: 'testRun',
            granularity: 'seconds',
        },
    }
);

// Indexes for efficient time-series queries
MetricsSchema.index({ testRun: 1, timestamp: 1 });
MetricsSchema.index({ test: 1, metricType: 1, timestamp: -1 });
MetricsSchema.index({ timestamp: -1 });

// Static method to get metrics for a time range
MetricsSchema.statics.getMetricsForTimeRange = async function (
    testRunId,
    metricType,
    startTime,
    endTime
) {
    return this.find({
        testRun: testRunId,
        metricType: metricType,
        timestamp: { $gte: startTime, $lte: endTime },
    }).sort({ timestamp: 1 });
};

// Static method to get aggregated metrics
MetricsSchema.statics.getAggregatedMetrics = async function (testRunId) {
    return this.aggregate([
        { $match: { testRun: mongoose.Types.ObjectId(testRunId) } },
        {
            $group: {
                _id: '$metricType',
                min: { $min: '$value' },
                max: { $max: '$value' },
                avg: { $avg: '$value' },
                count: { $sum: 1 },
            },
        },
    ]);
};

module.exports = mongoose.model('Metrics', MetricsSchema);
