const router = require('express').Router();
const course = require('../controllers/courseController');
const group = require('../controllers/groupController');
const assignment = require('../controllers/assignmentController');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate);

router.get('/mine', course.listMine);
router.get('/available', requireRole('student'), course.listAvailable);
router.post('/', requireRole('professor'), course.createCourse);

router.get('/:id', course.getCourse);
router.post('/:id/enroll', requireRole('student'), course.enroll);
router.get('/:id/students', requireRole('professor'), course.listStudents);

router.get('/:id/assignments', assignment.listForCourse);
router.post('/:id/assignments', requireRole('professor'), assignment.createAssignment);

router.get('/:id/group', requireRole('student'), group.getMyGroup);
router.post('/:id/groups', requireRole('student'), group.createGroup);

module.exports = router;
