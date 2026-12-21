const router = require('express').Router();
const c = require('../controllers/assignmentController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

// students
router.get('/mine', requireRole('student'), c.listForStudent);
router.post('/:id/confirm', requireRole('student'), c.confirmSubmission);

// professor
router.get('/', requireRole('admin'), c.listForAdmin);
router.post('/', requireRole('admin'), c.createAssignment);
router.get('/:id', requireRole('admin'), c.getOne);
router.put('/:id', requireRole('admin'), c.updateAssignment);
router.delete('/:id', requireRole('admin'), c.deleteAssignment);
router.get('/:id/tracking', requireRole('admin'), c.tracking);

module.exports = router;
