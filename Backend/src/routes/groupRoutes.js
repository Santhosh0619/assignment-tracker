const router = require('express').Router();
const group = require('../controllers/groupController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('student'));

router.post('/:id/members', group.addMember);
router.delete('/:id/members/:userId', group.removeMember);

module.exports = router;
