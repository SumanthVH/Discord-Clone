const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const auth = require('../middleware/authMiddleware');

// @route   POST /api/auth/register
// @desc    Register a user
// @access  Public
router.post('/register', authController.register);

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', authController.login);

// @route   GET /api/auth/me
// @desc    Get logged in user
// @access  Private
router.get('/me', auth, authController.getUser);

// @route   GET /api/auth/users
// @desc    Get all registered users (for DMs)
// @access  Private
router.get('/users', auth, authController.getAllUsers);

module.exports = router;
