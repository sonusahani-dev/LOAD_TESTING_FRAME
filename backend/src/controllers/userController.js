const { User } = require('../models');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

/**
 * User Controller
 * Handles user authentication and management
 */
class UserController {
    /**
     * Register a new user
     * POST /api/users/register
     */
    async register(req, res) {
        try {
            const { name, email, password, role } = req.body;

            // Check if user exists
            const existingUser = await User.findOne({ email });
            if (existingUser) {
                return res.status(400).json({
                    success: false,
                    error: 'User already exists with this email',
                });
            }

            const user = await User.create({
                name,
                email,
                password,
                role: role || 'user',
            });

            // Generate token
            const token = this.generateToken(user);

            logger.info(`User registered: ${user.email}`);

            res.status(201).json({
                success: true,
                data: {
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                    },
                    token,
                },
            });
        } catch (error) {
            logger.error(`Register failed: ${error.message}`);
            res.status(400).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Login user
     * POST /api/users/login
     */
    async login(req, res) {
        try {
            const { email, password } = req.body;

            // Find user with password
            const user = await User.findOne({ email }).select('+password');

            if (!user) {
                return res.status(401).json({
                    success: false,
                    error: 'Invalid credentials',
                });
            }

            // Check password
            const isMatch = await user.comparePassword(password);
            if (!isMatch) {
                return res.status(401).json({
                    success: false,
                    error: 'Invalid credentials',
                });
            }

            // Check if user is active
            if (!user.isActive) {
                return res.status(401).json({
                    success: false,
                    error: 'Account is deactivated',
                });
            }

            // Update last login
            user.lastLogin = new Date();
            await user.save();

            // Generate token
            const token = this.generateToken(user);

            logger.info(`User logged in: ${user.email}`);

            res.json({
                success: true,
                data: {
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        settings: user.settings,
                    },
                    token,
                },
            });
        } catch (error) {
            logger.error(`Login failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get current user
     * GET /api/users/me
     */
    async getMe(req, res) {
        try {
            const user = await User.findById(req.user._id);

            res.json({
                success: true,
                data: user,
            });
        } catch (error) {
            logger.error(`Get me failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Update user profile
     * PUT /api/users/me
     */
    async updateProfile(req, res) {
        try {
            const allowedUpdates = ['name', 'settings'];
            const updates = {};

            for (const key of allowedUpdates) {
                if (req.body[key] !== undefined) {
                    updates[key] = req.body[key];
                }
            }

            const user = await User.findByIdAndUpdate(
                req.user._id,
                updates,
                { new: true, runValidators: true }
            );

            logger.info(`User profile updated: ${user.email}`);

            res.json({
                success: true,
                data: user,
            });
        } catch (error) {
            logger.error(`Update profile failed: ${error.message}`);
            res.status(400).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Change password
     * PUT /api/users/password
     */
    async changePassword(req, res) {
        try {
            const { currentPassword, newPassword } = req.body;

            const user = await User.findById(req.user._id).select('+password');

            // Verify current password
            const isMatch = await user.comparePassword(currentPassword);
            if (!isMatch) {
                return res.status(400).json({
                    success: false,
                    error: 'Current password is incorrect',
                });
            }

            user.password = newPassword;
            await user.save();

            logger.info(`Password changed: ${user.email}`);

            res.json({
                success: true,
                message: 'Password updated successfully',
            });
        } catch (error) {
            logger.error(`Change password failed: ${error.message}`);
            res.status(400).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Generate API key
     * POST /api/users/api-key
     */
    async generateApiKey(req, res) {
        try {
            const user = await User.findById(req.user._id);
            const apiKey = user.generateApiKey();
            await user.save();

            logger.info(`API key generated: ${user.email}`);

            res.json({
                success: true,
                data: {
                    apiKey,
                    message: 'Store this key securely. It will not be shown again.',
                },
            });
        } catch (error) {
            logger.error(`Generate API key failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Get all users (admin only)
     * GET /api/users
     */
    async getAllUsers(req, res) {
        try {
            const { page = 1, limit = 10, role, search } = req.query;

            const query = {};
            if (role) query.role = role;
            if (search) {
                query.$or = [
                    { name: { $regex: search, $options: 'i' } },
                    { email: { $regex: search, $options: 'i' } },
                ];
            }

            const users = await User.find(query)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(parseInt(limit));

            const total = await User.countDocuments(query);

            res.json({
                success: true,
                data: users,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit),
                },
            });
        } catch (error) {
            logger.error(`Get users failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Update user (admin only)
     * PUT /api/users/:id
     */
    async updateUser(req, res) {
        try {
            const { id } = req.params;
            const { role, isActive } = req.body;

            const user = await User.findByIdAndUpdate(
                id,
                { role, isActive },
                { new: true, runValidators: true }
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    error: 'User not found',
                });
            }

            logger.info(`User updated by admin: ${user.email}`);

            res.json({
                success: true,
                data: user,
            });
        } catch (error) {
            logger.error(`Update user failed: ${error.message}`);
            res.status(400).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Delete user (admin only)
     * DELETE /api/users/:id
     */
    async deleteUser(req, res) {
        try {
            const { id } = req.params;

            const user = await User.findByIdAndDelete(id);

            if (!user) {
                return res.status(404).json({
                    success: false,
                    error: 'User not found',
                });
            }

            logger.info(`User deleted: ${user.email}`);

            res.json({
                success: true,
                message: 'User deleted successfully',
            });
        } catch (error) {
            logger.error(`Delete user failed: ${error.message}`);
            res.status(500).json({
                success: false,
                error: error.message,
            });
        }
    }

    /**
     * Generate JWT token
     * @private
     */
    generateToken(user) {
        return jwt.sign(
            { id: user._id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );
    }
}

module.exports = new UserController();
