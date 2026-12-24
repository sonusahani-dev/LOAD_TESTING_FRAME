const express = require('express');
const router = express.Router();
const { userController } = require('../controllers');
const { auth, authorize } = require('../middleware/auth');
const { userValidation, commonValidation } = require('../middleware/validation');

/**
 * User Routes
 * @route /api/users
 */

// Public routes
router.post('/register', userValidation.register, userController.register.bind(userController));
router.post('/login', userValidation.login, userController.login.bind(userController));

// Protected routes
router.get('/me', auth, userController.getMe.bind(userController));
router.put('/me', auth, userController.updateProfile.bind(userController));
router.put('/password', auth, userValidation.changePassword, userController.changePassword.bind(userController));
router.post('/api-key', auth, userController.generateApiKey.bind(userController));

// Admin routes
router.get('/', auth, authorize('admin'), userController.getAllUsers.bind(userController));
router.put('/:id', auth, authorize('admin'), commonValidation.mongoId, userController.updateUser.bind(userController));
router.delete('/:id', auth, authorize('admin'), commonValidation.mongoId, userController.deleteUser.bind(userController));

module.exports = router;
