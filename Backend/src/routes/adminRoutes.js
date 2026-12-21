const router = require('express').Router();
const { listGroups, analytics } = require('../controllers/adminController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('admin'));

router.get('/groups', listGroups);
router.get('/analytics', analytics);

module.exports = router;
