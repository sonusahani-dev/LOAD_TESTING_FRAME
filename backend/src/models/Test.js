const mongoose = require('mongoose');

/**
 * Test Model
 * Stores load test configurations, scripts, and metadata
 */
const TestSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Test name is required'],
            trim: true,
            maxlength: [100, 'Test name cannot exceed 100 characters'],
        },
        description: {
            type: String,
            trim: true,
            maxlength: [500, 'Description cannot exceed 500 characters'],
        },
        engine: {
            type: String,
            enum: ['k6', 'jmeter'],
            default: 'k6',
            required: true,
        },
        type: {
            type: String,
            enum: ['smoke', 'load', 'stress', 'spike', 'soak', 'custom'],
            default: 'load',
        },
        targetUrl: {
            type: String,
            required: [true, 'Target URL is required'],
        },
        // k6-specific script content
        k6Script: {
            type: String,
        },
        // JMeter test plan file path
        jmeterTestPlan: {
            type: String,
        },
        // Test configuration
        config: {
            virtualUsers: {
                type: Number,
                default: 10,
                min: 1,
                max: 10000,
            },
            duration: {
                type: Number, // in seconds
                default: 60,
                min: 1,
            },
            rampUp: {
                type: Number, // in seconds
                default: 10,
            },
            stages: [
                {
                    duration: String,
                    target: Number,
                },
            ],
            thresholds: {
                responseTime: {
                    p95: { type: Number, default: 500 },
                    p99: { type: Number, default: 1000 },
                },
                errorRate: {
                    type: Number,
                    default: 0.1, // 10%
                },
            },
            headers: {
                type: Map,
                of: String,
            },
            body: {
                type: mongoose.Schema.Types.Mixed,
            },
            method: {
                type: String,
                enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
                default: 'GET',
            },
        },
        // Scheduling
        schedule: {
            enabled: { type: Boolean, default: false },
            cron: String,
            nextRun: Date,
        },
        // Tags for organization
        tags: [String],
        // Status
        status: {
            type: String,
            enum: ['draft', 'active', 'archived'],
            default: 'draft',
        },
        // Owner reference
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
        lastRunAt: Date,
        runCount: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Virtual for test runs
TestSchema.virtual('testRuns', {
    ref: 'TestRun',
    localField: '_id',
    foreignField: 'test',
});

// Index for efficient queries
TestSchema.index({ name: 'text', description: 'text' });
TestSchema.index({ status: 1, createdAt: -1 });
TestSchema.index({ tags: 1 });

module.exports = mongoose.model('Test', TestSchema);
