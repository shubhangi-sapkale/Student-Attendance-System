const router = require("express").Router();
const ClassModel = require("../models/Class");
const User = require("../models/User");
const Student = require("../models/Student");
const Attendance = require("../models/Attendance");
const Lecture = require("../models/Lecture");
const Subject = require("../models/Subject");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

router.use(auth);

router.get("/", async (req, res) => {
  if (req.user.role === "Student") {
    const s = await Student.findById(req.user.studentRef);
    return res.json(s ? await ClassModel.find({ name: s.class, division: s.division }) : []);
  }

  if (req.user.role === "Teacher") {
    const u = await User.findById(req.user.id).select("assignedClasses");
    return res.json(await ClassModel.find({ _id: { $in: u?.assignedClasses || [] } }).sort({ name: 1, division: 1 }));
  }

  res.json(await ClassModel.find().sort({ name: 1, division: 1 }));
});

router.post("/", role("Admin"), async (req, res) => {
  try {
    const c = await ClassModel.create(req.body);
    res.status(201).json(c);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "This class and division already exist." });
    throw e;
  }
});

router.put("/:id", role("Admin"), async (req, res) => {
  const existing = await ClassModel.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: "Class not found." });

  const nextName = req.body.name ?? existing.name;
  const nextDivision = req.body.division ?? existing.division;

  const identityChanged = nextName !== existing.name || nextDivision !== existing.division;
  if (identityChanged) {
    const [studentCount, lectureCount, subjectCount, attendanceCount] = await Promise.all([
      Student.countDocuments({ class: existing.name, division: existing.division }),
      Lecture.countDocuments({ class: existing.name, division: existing.division }),
      Subject.countDocuments({ class: existing.name, division: existing.division }),
      Attendance.countDocuments({ class: existing.name, division: existing.division })
    ]);
    if (studentCount || lectureCount || subjectCount || attendanceCount) {
      return res.status(409).json({
        message: "Class name/division cannot be changed while students, subjects, lectures or attendance records use this class. Change only the academic year or migrate the data first."
      });
    }
  }

  try {
    const c = await ClassModel.findByIdAndUpdate(req.params.id, {
      name: nextName,
      division: nextDivision,
      academicYear: req.body.academicYear ?? existing.academicYear
    }, { new: true, runValidators: true });
    res.json(c);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "This class and division already exist." });
    throw e;
  }
});

router.delete("/:id", role("Admin"), async (req, res) => {
  const c = await ClassModel.findById(req.params.id);
  if (!c) return res.status(404).json({ message: "Class not found." });

  const [studentCount, teacherCount, lectureCount, subjectCount, attendanceCount] = await Promise.all([
    Student.countDocuments({ class: c.name, division: c.division }),
    User.countDocuments({ role: "Teacher", assignedClasses: c._id }),
    Lecture.countDocuments({ class: c.name, division: c.division }),
    Subject.countDocuments({ class: c.name, division: c.division }),
    Attendance.countDocuments({ class: c.name, division: c.division })
  ]);

  if (studentCount || teacherCount || lectureCount || subjectCount || attendanceCount) {
    return res.status(409).json({
      message: "Class cannot be deleted because students, teachers, subjects, lectures or attendance records are associated with it."
    });
  }

  await c.deleteOne();
  res.json({ message: "Class deleted." });
});

module.exports = router;
