const router = require('express').Router();
const a = require('../controllers/assignmentController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

router.get('/:id', a.getAssignment);
router.put('/:id', requireRole('professor'), a.updateAssignment);
router.delete('/:id', requireRole('professor'), a.deleteAssignment);
router.get('/:id/submissions', requireRole('professor'), a.submissions);
router.post('/:id/acknowledge', requireRole('student'), a.acknowledge);

module.exports = router;
