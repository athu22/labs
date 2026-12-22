const express = require('express');
const router = express.Router();
const { approveRegistration, getPendingRegistrations } = require('../controllers/registrationController');
const { optionalAuth, requireRole } = require('../middleware/authMiddleware');

router.get('/pending', optionalAuth, requireRole('super-admin', 'admin'), getPendingRegistrations);
router.put('/approve/:id', optionalAuth, requireRole('super-admin', 'admin'), approveRegistration);

module.exports = router;
