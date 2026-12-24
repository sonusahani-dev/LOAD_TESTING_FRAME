const { body, param, query, validationResult } = require('express-validator');

/**
 * Validation Middleware
 * Express-validator rules for API endpoints
 */

// Handle validation results
const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            errors: errors.array().map(err => ({
                field: err.path,
                message: err.msg,
            })),
        });
    }
    next();
};

// Test validation rules
const testValidation = {
    create: [
        body('name')
            .trim()
            .notEmpty()
            .withMessage('Name is required'),
        body('targetUrl')
            .trim()
            .notEmpty()
            .withMessage('Target URL is required'),
        body('engine')
            .optional()
            .isIn(['k6', 'jmeter'])
            .withMessage('Engine must be k6 or jmeter'),
        body('type')
            .optional()
            .isIn(['smoke', 'load', 'stress', 'spike', 'soak', 'custom'])
            .withMessage('Invalid test type'),
        // Make config validations optional and lenient
        body('config.virtualUsers')
            .optional()
            .toInt(),
        body('config.duration')
            .optional()
            .toInt(),
        validate,
    ],

    update: [
        param('id').isMongoId().withMessage('Invalid test ID'),
        body('name')
            .optional()
            .trim()
            .isLength({ max: 100 })
            .withMessage('Name cannot exceed 100 characters'),
        body('targetUrl')
            .optional()
            .trim()
            .isURL()
            .withMessage('Must be a valid URL'),
        validate,
    ],
};

// User validation rules
const userValidation = {
    register: [
        body('name')
            .trim()
            .notEmpty()
            .withMessage('Name is required')
            .isLength({ max: 100 })
            .withMessage('Name cannot exceed 100 characters'),
        body('email')
            .trim()
            .notEmpty()
            .withMessage('Email is required')
            .isEmail()
            .withMessage('Must be a valid email'),
        body('password')
            .notEmpty()
            .withMessage('Password is required')
            .isLength({ min: 8 })
            .withMessage('Password must be at least 8 characters'),
        validate,
    ],

    login: [
        body('email')
            .trim()
            .notEmpty()
            .withMessage('Email is required')
            .isEmail()
            .withMessage('Must be a valid email'),
        body('password')
            .notEmpty()
            .withMessage('Password is required'),
        validate,
    ],

    changePassword: [
        body('currentPassword')
            .notEmpty()
            .withMessage('Current password is required'),
        body('newPassword')
            .notEmpty()
            .withMessage('New password is required')
            .isLength({ min: 8 })
            .withMessage('New password must be at least 8 characters'),
        validate,
    ],
};

// Common validations
const commonValidation = {
    mongoId: [
        param('id').isMongoId().withMessage('Invalid ID'),
        validate,
    ],

    pagination: [
        query('page')
            .optional()
            .isInt({ min: 1 })
            .withMessage('Page must be a positive integer'),
        query('limit')
            .optional()
            .isInt({ min: 1, max: 100 })
            .withMessage('Limit must be between 1 and 100'),
        validate,
    ],
};

module.exports = {
    validate,
    testValidation,
    userValidation,
    commonValidation,
};
