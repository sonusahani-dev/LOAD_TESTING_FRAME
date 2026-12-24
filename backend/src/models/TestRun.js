const mongoose = require('mongoose');

/**
 * TestRun Model
 * Records individual test execution instances with results
 */
const TestRunSchema = new mongoose.Schema(
    {
        test: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Test',
            required: true,
        },
        runNumber: {
            type: Number,
            required: true,
        },
        engine: {
            type: String,
            enum: ['k6', 'jmeter'],
            required: true,
        },
        status: {
            type: String,
            enum: ['pending', 'running', 'completed', 'failed', 'cancelled', 'timeout'],
            default: 'pending',
        },
        // Timing information
        startedAt: Date,
        completedAt: Date,
        duration: Number, // in milliseconds

        // Config snapshot at time of run
        configSnapshot: {
            virtualUsers: Number,
            duration: Number,
            targetUrl: String,
        },

        // Summary metrics
        summary: {
            totalRequests: { type: Number, default: 0 },
            successfulRequests: { type: Number, default: 0 },
            failedRequests: { type: Number, default: 0 },

            // Response time metrics (in ms)
            responseTime: {
                min: Number,
                max: Number,
                avg: Number,
                median: Number,
                p90: Number,
                p95: Number,
                p99: Number,
            },

            // Throughput
            requestsPerSecond: Number,
            dataReceived: Number, // bytes
            dataSent: Number, // bytes

            // Error details
            errorRate: Number,
            errors: [
                {
                    code: String,
                    message: String,
                    count: Number,
                },
            ],

            // Virtual users
            peakVUs: Number,
        },

        // Threshold results
        thresholds: {
            passed: { type: Boolean, default: true },
            results: [
                {
                    name: String,
                    value: Number,
                    threshold: Number,
                    passed: Boolean,
                },
            ],
        },

        // Raw output/logs
        logs: {
            type: String,
            select: false, // Don't include by default (can be large)
        },

        // Output file paths
        outputFiles: {
            json: String,
            csv: String,
            html: String,
        },

        // Who triggered the run
        triggeredBy: {
            type: String,
            enum: ['manual', 'scheduled', 'ci', 'api'],
            default: 'manual',
        },
        triggeredByUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },

        // Error information if failed
        error: {
            message: String,
            stack: String,
        },

        // Environment info
        environment: {
            hostname: String,
            k6Version: String,
            jmeterVersion: String,
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Index for efficient queries
TestRunSchema.index({ test: 1, createdAt: -1 });
TestRunSchema.index({ status: 1 });
TestRunSchema.index({ startedAt: -1 });

// Virtual for duration in human readable format
TestRunSchema.virtual('durationFormatted').get(function () {
    if (!this.duration) return null;
    const seconds = Math.floor(this.duration / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
        return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
});

// Pre-save middleware to calculate duration
TestRunSchema.pre('save', function (next) {
    if (this.startedAt && this.completedAt) {
        this.duration = this.completedAt - this.startedAt;
    }
    next();
});

module.exports = mongoose.model('TestRun', TestRunSchema);
