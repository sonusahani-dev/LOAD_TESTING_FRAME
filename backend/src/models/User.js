const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User Model
 * Stores user accounts for authentication and authorization
 */
const UserSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
            maxlength: [100, 'Name cannot exceed 100 characters'],
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [
                /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
                'Please provide a valid email',
            ],
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: [8, 'Password must be at least 8 characters'],
            select: false, // Don't include password by default
        },
        role: {
            type: String,
            enum: ['admin', 'user', 'viewer'],
            default: 'user',
        },
        avatar: {
            type: String,
        },
        // API key for programmatic access
        apiKey: {
            type: String,
            unique: true,
            sparse: true,
        },
        // Account status
        isActive: {
            type: Boolean,
            default: true,
        },
        isVerified: {
            type: Boolean,
            default: false,
        },
        // Settings
        settings: {
            notifications: {
                email: { type: Boolean, default: true },
                testComplete: { type: Boolean, default: true },
                testFailed: { type: Boolean, default: true },
            },
            defaultEngine: {
                type: String,
                enum: ['k6', 'jmeter'],
                default: 'k6',
            },
            timezone: {
                type: String,
                default: 'UTC',
            },
        },
        // Password reset
        resetPasswordToken: String,
        resetPasswordExpires: Date,

        // Last activity
        lastLogin: Date,
        lastActivity: Date,
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Index for efficient queries
UserSchema.index({ email: 1 });
UserSchema.index({ apiKey: 1 });

// Hash password before saving
UserSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }

    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// Generate API key
UserSchema.methods.generateApiKey = function () {
    const crypto = require('crypto');
    this.apiKey = `ltf_${crypto.randomBytes(32).toString('hex')}`;
    return this.apiKey;
};

// Virtual for tests created by user
UserSchema.virtual('tests', {
    ref: 'Test',
    localField: '_id',
    foreignField: 'createdBy',
});

module.exports = mongoose.model('User', UserSchema);
