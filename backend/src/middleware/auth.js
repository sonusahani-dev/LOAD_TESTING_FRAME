const jwt = require('jsonwebtoken');
const { User } = require('../models');
const logger = require('../utils/logger');

/**
 * Authentication Middleware
 * Verifies JWT token or API key
 */
const auth = async (req, res, next) => {
    try {
        let token;

        // Check for Bearer token
        if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }
        // Check for API key
        else if (req.headers['x-api-key']) {
            const apiKey = req.headers['x-api-key'];
            const user = await User.findOne({ apiKey, isActive: true });

            if (!user) {
                return res.status(401).json({
                    success: false,
                    error: 'Invalid API key',
                });
            }

            req.user = user;
            return next();
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                error: 'Not authorized to access this route',
            });
        }

        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'User not found',
            });
        }

        if (!user.isActive) {
            return res.status(401).json({
                success: false,
                error: 'Account is deactivated',
            });
        }

        req.user = user;
        next();
    } catch (error) {
        logger.error(`Auth middleware error: ${error.message}`);
        return res.status(401).json({
            success: false,
            error: 'Not authorized to access this route',
        });
    }
};

/**
 * Optional Auth Middleware
 * Attempts to authenticate but doesn't require it
 */
const optionalAuth = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (token) {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id);
            if (user && user.isActive) {
                req.user = user;
            }
        }

        next();
    } catch (error) {
        // Continue without authentication
        next();
    }
};

/**
 * Role Authorization Middleware
 * Restricts access based on user role
 */
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Not authorized',
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                error: `Role ${req.user.role} is not authorized to access this route`,
            });
        }

        next();
    };
};

module.exports = { auth, optionalAuth, authorize };
