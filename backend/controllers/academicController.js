const Subject = require("../models/Subject");
const Lecture = require("../models/Lecture");
const ClassModel = require("../models/Class");
const User = require("../models/User");
const Student = require("../models/Student");
const Attendance = require("../models/Attendance");

async function teacherClasses(id) {
  const u = await User.findById(id).select("assignedClasses");
  return ClassModel.find({ _id: { $in: u?.assignedClasses || [] } });
}

function isOneHour(startTime, endTime) {
  const [sh, sm] = String(startTime).split(":").map(Number);
  const [eh, em] = String(endTime).split(":").map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return false;
  return (eh * 60 + em) - (sh * 60 + sm) === 60;
}

exports.listSubjects = async (req, res) => {
  const filter = {};
  if (req.query.class) filter.class = req.query.class;
  if (req.query.division) filter.division = req.query.division;

  if (req.user.role === "Student") {
    const s = await Student.findById(req.user.studentRef);
    if (!s) return res.status(404).json({ message: "Student profile not found." });
    filter.class = s.class;
    filter.division = s.division;
  } else if (req.user.role === "Teacher") {
    const cs = await teacherClasses(req.user.id);
    if (req.query.class && req.query.division) {
      if (!cs.some(c => c.name === req.query.class && c.division === req.query.division)) {
        return res.status(403).json({ message: "You are not assigned to this class." });
      }
    } else {
      filter.$or = cs.map(c => ({ class: c.name, division: c.division }));
      if (!filter.$or.length) return res.json([]);
    }
  }

  res.json(await Subject.find(filter).sort({ class: 1, division: 1, name: 1 }));
};

exports.createSubject = async (req, res) => {
  const { name, code, class: cls, division } = req.body;
  if (!name || !code || !cls || !division) {
    return res.status(400).json({ message: "Subject name, code, class and division are required." });
  }
  const classExists = await ClassModel.exists({ name: cls, division });
  if (!classExists) return res.status(400).json({ message: "Create the class/division before adding a subject." });
  res.status(201).json(await Subject.create({ name, code, class: cls, division }));
};

exports.updateSubject = async (req, res) => {
  const s = await Subject.findById(req.params.id);
  if (!s) return res.status(404).json({ message: "Subject not found." });

  const next = { ...req.body };
  if (next.class || next.division) {
    const cls = next.class || s.class;
    const div = next.division || s.division;
    if (!(await ClassModel.exists({ name: cls, division: div }))) {
      return res.status(400).json({ message: "The selected class/division does not exist." });
    }
  }

  const updated = await Subject.findByIdAndUpdate(req.params.id, next, {
    new: true,
    runValidators: true
  });
  res.json(updated);
};

exports.deleteSubject = async (req, res) => {
  if (await Lecture.exists({ subjectId: req.params.id })) {
    return res.status(409).json({ message: "Subject cannot be deleted while lecture slots use it." });
  }
  const s = await Subject.findByIdAndDelete(req.params.id);
  if (!s) return res.status(404).json({ message: "Subject not found." });
  res.json({ message: "Subject deleted." });
};

exports.listLectures = async (req, res) => {
  const filter = { active: true };
  if (req.query.class) filter.class = req.query.class;
  if (req.query.division) filter.division = req.query.division;
  if (req.query.dayOfWeek !== undefined) filter.dayOfWeek = Number(req.query.dayOfWeek);

  if (req.user.role === "Teacher") {
    filter.teacherId = req.user.id;
  }

  if (req.user.role === "Student") {
    const s = await Student.findById(req.user.studentRef);
    if (!s) return res.status(404).json({ message: "Student profile not found." });
    filter.class = s.class;
    filter.division = s.division;
  }

  res.json(await Lecture.find(filter)
    .populate("subjectId", "name code")
    .populate("teacherId", "fullName email")
    .sort({ dayOfWeek: 1, lectureNumber: 1, startTime: 1 }));
};

exports.createLecture = async (req, res) => {
  const {
    subjectId, teacherId, class: cls, division,
    dayOfWeek, lectureNumber, startTime, endTime, room
  } = req.body;

  const subject = await Subject.findById(subjectId);
  const teacher = await User.findOne({ _id: teacherId, role: "Teacher" });

  if (!subject || !teacher) {
    return res.status(400).json({ message: "Valid subject and teacher are required." });
  }

  if (subject.class !== cls || subject.division !== division) {
    return res.status(400).json({ message: "Subject class/division mismatch." });
  }

  if (!(await ClassModel.exists({ name: cls, division }))) {
    return res.status(400).json({ message: "Class/division does not exist." });
  }

  if (!(await ClassModel.exists({
    _id: { $in: teacher.assignedClasses || [] },
    name: cls,
    division
  }))) {
    return res.status(400).json({ message: "Teacher is not assigned to this class." });
  }

  if (!isOneHour(startTime, endTime)) {
    return res.status(400).json({ message: "Every lecture must be exactly 60 minutes." });
  }

  const lecture = await Lecture.create({
    subjectId,
    teacherId,
    class: cls,
    division,
    dayOfWeek: Number(dayOfWeek),
    lectureNumber: Number(lectureNumber),
    startTime,
    endTime,
    durationMinutes: 60,
    room
  });

  res.status(201).json(lecture);
};

exports.updateLecture = async (req, res) => {
  const existing = await Lecture.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: "Lecture not found." });

  const data = { ...req.body };
  const start = data.startTime || existing.startTime;
  const end = data.endTime || existing.endTime;

  if (!isOneHour(start, end)) {
    return res.status(400).json({ message: "Every lecture must be exactly 60 minutes." });
  }

  if (data.subjectId) {
    const subject = await Subject.findById(data.subjectId);
    if (!subject) return res.status(400).json({ message: "Subject not found." });
    const cls = data.class || existing.class;
    const div = data.division || existing.division;
    if (subject.class !== cls || subject.division !== div) {
      return res.status(400).json({ message: "Subject class/division mismatch." });
    }
  }

  if (data.teacherId) {
    const teacher = await User.findOne({ _id: data.teacherId, role: "Teacher" });
    if (!teacher) return res.status(400).json({ message: "Teacher not found." });
    const cls = data.class || existing.class;
    const div = data.division || existing.division;
    if (!(await ClassModel.exists({
      _id: { $in: teacher.assignedClasses || [] },
      name: cls,
      division: div
    }))) {
      return res.status(400).json({ message: "Teacher is not assigned to this class." });
    }
  }

  data.durationMinutes = 60;
  const updated = await Lecture.findByIdAndUpdate(req.params.id, data, {
    new: true,
    runValidators: true
  });
  res.json(updated);
};

exports.deleteLecture = async (req, res) => {
  if (await Attendance.exists({ lectureId: req.params.id })) {
    return res.status(409).json({ message: "Lecture cannot be deleted because attendance already exists." });
  }
  const l = await Lecture.findByIdAndDelete(req.params.id);
  if (!l) return res.status(404).json({ message: "Lecture not found." });
  res.json({ message: "Lecture deleted." });
};
