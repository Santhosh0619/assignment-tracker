const router = require('express').Router();
const c = require('../controllers/groupController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('student'));

router.post('/', c.createGroup);
router.get('/mine', c.getMyGroup);
router.post('/:id/members', c.addMember);
router.delete('/:id/members/:userId', c.removeMember);

module.exports = router;
