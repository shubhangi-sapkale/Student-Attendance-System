const Attendance = require("../models/Attendance");
const Student = require("../models/Student");
const Notification = require("../models/Notification");
const Lecture = require("../models/Lecture");
const User = require("../models/User");
const ClassModel = require("../models/Class");
const { sendAbsentNotification } = require("../services/notificationService");

function parseDateOnly(value) {
  if (!value) throw new Error("Invalid date.");
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const raw = String(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (match) {
    const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(d.getTime())) throw new Error("Invalid date.");
    return d;
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date.");
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function dayStart(value) { return parseDateOnly(value); }
function dayEnd(value) {
  const d = dayStart(value);
  d.setHours(23, 59, 59, 999);
  return d;
}

async function teacherCanClass(userId, cls, div) {
  const u = await User.findById(userId).select("assignedClasses");
  return !!(await ClassModel.exists({
    _id: { $in: u?.assignedClasses || [] },
    name: cls,
    division: div
  }));
}

async function notifyIfNeeded(attendance, student, date) {
  if (attendance.status !== "Absent") return null;

  const existing = await Notification.findOne({ attendanceId: attendance._id });
  if (existing?.status === "success") return existing;

  const result = await sendAbsentNotification({
    student,
    date,
    subject: attendance.subjectId,
    lectureNumber: attendance.lectureNumber,
    startTime: attendance.startTime,
    endTime: attendance.endTime
  });

  if (existing) {
    existing.status = result.success ? "success" : "failed";
    existing.providerMessageId = result.providerMessageId;
    existing.sentAt = result.sentAt;
    existing.message = result.message;
    existing.errorMessage = result.errorMessage;
    return existing.save();
  }

  return Notification.create({
    studentId: student._id,
    attendanceId: attendance._id,
    parentPhone: student.parentPhone,
    message: result.message,
    status: result.success ? "success" : "failed",
    providerMessageId: result.providerMessageId,
    sentAt: result.sentAt,
    errorMessage: result.errorMessage
  });
}

async function assertLectureAccess(req, lecture) {
  if (!lecture) return false;
  if (req.user.role === "Admin") return true;
  if (req.user.role === "Teacher") {
    return String(lecture.teacherId) === String(req.user.id) &&
      await teacherCanClass(req.user.id, lecture.class, lecture.division);
  }
  return false;
}

exports.saveLecture = async (req, res) => {
  const { lectureId, date, records } = req.body;
  if (!lectureId || !date || !Array.isArray(records) || !records.length) {
    return res.status(400).json({ message: "Lecture, date and attendance records are required." });
  }

  const lecture = await Lecture.findById(lectureId);
  if (!lecture) return res.status(404).json({ message: "Lecture not found." });
  if (!(await assertLectureAccess(req, lecture))) {
    return res.status(403).json({ message: "You are not authorized to mark this lecture." });
  }

  let selectedDate;
  try { selectedDate = dayStart(date); }
  catch { return res.status(400).json({ message: "Invalid date." }); }

  if (selectedDate.getDay() !== lecture.dayOfWeek) {
    return res.status(400).json({ message: "This lecture is not scheduled for the selected day." });
  }

  const students = await Student.find({
    class: lecture.class,
    division: lecture.division,
    status: "Active"
  });
  const allowed = new Map(students.map(s => [String(s._id), s]));
  const results = [];

  for (const r of records) {
    if (!["Present", "Absent"].includes(r.status)) {
      return res.status(400).json({ message: "Attendance status must be Present or Absent." });
    }

    const student = allowed.get(String(r.studentId));
    if (!student) {
      return res.status(403).json({ message: "One or more students do not belong to this lecture's class." });
    }

    let a = await Attendance.findOne({
      studentId: student._id,
      lectureId: lecture._id,
      date: selectedDate
    });

    const old = a?.status;

    if (a) {
      a.status = r.status;
      a.markedBy = req.user.id;
      a.teacherId = lecture.teacherId;
      a.subjectId = lecture.subjectId;
      a.class = lecture.class;
      a.division = lecture.division;
      a.lectureNumber = lecture.lectureNumber;
      a.startTime = lecture.startTime;
      a.endTime = lecture.endTime;
      a.updatedAt = new Date();
      await a.save();
    } else {
      a = await Attendance.create({
        studentId: student._id,
        lectureId: lecture._id,
        subjectId: lecture.subjectId,
        teacherId: lecture.teacherId,
        lectureNumber: lecture.lectureNumber,
        startTime: lecture.startTime,
        endTime: lecture.endTime,
        date: selectedDate,
        status: r.status,
        class: lecture.class,
        division: lecture.division,
        markedBy: req.user.id
      });
    }

    if (r.status === "Absent" && old !== "Absent") {
      await notifyIfNeeded(a, student, selectedDate);
    }
    results.push(a);
  }

  const present = results.filter(x => x.status === "Present").length;
  const absent = results.length - present;

  res.json({
    message: "Lecture attendance submitted successfully.",
    lectureId: lecture._id,
    total: results.length,
    present,
    absent,
    percentage: results.length ? Number((present / results.length * 100).toFixed(2)) : 0
  });
};

exports.lecture = async (req, res) => {
  const { lectureId, date } = req.query;
  if (!lectureId || !date) return res.status(400).json({ message: "Lecture and date are required." });

  const l = await Lecture.findById(lectureId)
    .populate("subjectId", "name code")
    .populate("teacherId", "fullName");

  if (!l) return res.status(404).json({ message: "Lecture not found." });

  if (req.user.role === "Teacher" && !(await assertLectureAccess(req, l))) {
    return res.status(403).json({ message: "You are not authorized to view this lecture." });
  }

  let d;
  try { d = dayStart(date); }
  catch { return res.status(400).json({ message: "Invalid date." }); }

  if (req.user.role === "Student") {
    const st = await Student.findById(req.user.studentRef);
    if (!st || st.class !== l.class || st.division !== l.division) {
      return res.status(403).json({ message: "You are not authorized to view this lecture." });
    }
  }

  const students = await Student.find({
    class: l.class,
    division: l.division,
    status: "Active"
  }).sort({ rollNumber: 1 });

  const records = await Attendance.find({ lectureId: l._id, date: d });
  const map = new Map(records.map(a => [String(a.studentId), a]));

  res.json({
    lecture: l,
    date: d,
    students: students.map(s => ({
      ...s.toObject(),
      attendance: map.get(String(s._id)) || null
    }))
  });
};

exports.studentMe = async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ message: "Student login required." });

  const s = await Student.findById(req.user.studentRef);
  if (!s) return res.status(404).json({ message: "Student profile not found." });

  const match = { studentId: s._id };
  if (req.query.subjectId) match.subjectId = req.query.subjectId;

  const records = await Attendance.find(match)
    .populate("subjectId", "name code")
    .populate("lectureId", "lectureNumber startTime endTime")
    .sort({ date: -1, lectureNumber: 1 });

  const grouped = {};
  for (const r of records) {
    const key = String(r.subjectId?._id || r.subjectId);
    if (!grouped[key]) {
      grouped[key] = { subject: r.subjectId, present: 0, absent: 0, total: 0, percentage: 0 };
    }
    grouped[key].total++;
    if (r.status === "Present") grouped[key].present++;
    else grouped[key].absent++;
  }

  Object.values(grouped).forEach(g => {
    g.percentage = g.total ? Number((g.present / g.total * 100).toFixed(2)) : 0;
  });

  const present = records.filter(r => r.status === "Present").length;
  const absent = records.length - present;

  res.json({
    student: s,
    overall: {
      total: records.length,
      present,
      absent,
      percentage: records.length ? Number((present / records.length * 100).toFixed(2)) : 0
    },
    subjects: Object.values(grouped),
    records
  });
};

exports.studentHistory = async (req, res) => {
  const student = await Student.findById(req.params.studentId);
  if (!student) return res.status(404).json({ message: "Student not found." });

  if (req.user.role === "Student" && String(req.user.studentRef) !== String(student._id)) {
    return res.status(403).json({ message: "You can only view your own attendance." });
  }

  if (req.user.role === "Teacher" &&
      !(await teacherCanClass(req.user.id, student.class, student.division))) {
    return res.status(403).json({ message: "You are not assigned to this class." });
  }

  const filter = { studentId: student._id };
  if (req.query.subjectId) filter.subjectId = req.query.subjectId;

  const records = await Attendance.find(filter)
    .populate("subjectId", "name code")
    .populate("lectureId", "lectureNumber startTime endTime")
    .sort({ date: 1, lectureNumber: 1 });

  const present = records.filter(x => x.status === "Present").length;

  res.json({
    student,
    totalDays: records.length,
    presentDays: present,
    absentDays: records.length - present,
    percentage: records.length ? Number((present / records.length * 100).toFixed(2)) : 0,
    records
  });
};

exports.daily = async (req, res) => {
  let start;
  try { start = dayStart(req.query.date || new Date()); }
  catch { return res.status(400).json({ message: "Invalid date." }); }

  const filter = { date: start };
  if (req.query.lectureId) filter.lectureId = req.query.lectureId;
  if (req.query.class) filter.class = req.query.class;
  if (req.query.division) filter.division = req.query.division;

  if (req.user.role === "Student") filter.studentId = req.user.studentRef;
  if (req.user.role === "Teacher") filter.teacherId = req.user.id;

  const rows = await Attendance.find(filter)
    .populate("studentId", "studentId fullName rollNumber class division parentName")
    .populate("subjectId", "name code")
    .populate("lectureId", "lectureNumber startTime endTime");

  const ns = await Notification.find({ attendanceId: { $in: rows.map(x => x._id) } });
  const nm = new Map(ns.map(n => [String(n.attendanceId), n.status]));

  const present = rows.filter(x => x.status === "Present").length;
  const absent = rows.length - present;

  res.json({
    date: start,
    total: rows.length,
    present,
    absent,
    percentage: rows.length ? Number((present / rows.length * 100).toFixed(2)) : 0,
    records: rows.map(r => ({
      ...r.toObject(),
      notificationStatus: nm.get(String(r._id)) || "Not sent"
    }))
  });
};

exports.update = async (req, res) => {
  if (!["Present", "Absent"].includes(req.body.status)) {
    return res.status(400).json({ message: "Attendance status must be Present or Absent." });
  }

  const a = await Attendance.findById(req.params.id);
  if (!a) return res.status(404).json({ message: "Attendance not found." });

  if (req.user.role === "Teacher" &&
      String(a.teacherId) !== String(req.user.id) &&
      String(a.markedBy) !== String(req.user.id)) {
    return res.status(403).json({ message: "You are not authorized to update this attendance." });
  }

  if (req.user.role === "Student") {
    return res.status(403).json({ message: "Students cannot modify attendance." });
  }

  if (req.user.role === "Teacher" &&
      !(await teacherCanClass(req.user.id, a.class, a.division))) {
    return res.status(403).json({ message: "You are not assigned to this class." });
  }

  const old = a.status;
  a.status = req.body.status;
  a.updatedAt = new Date();
  await a.save();

  if (a.status === "Absent" && old !== "Absent") {
    const s = await Student.findById(a.studentId);
    if (s) await notifyIfNeeded(a, s, a.date);
  }

  res.json(a);
};

exports.dashboardToday = async (req, res) => {
  if (req.user.role === "Student") return exports.studentMe(req, res);

  const date = dayStart(new Date());
  const filter = { date };
  if (req.user.role === "Teacher") filter.teacherId = req.user.id;

  const records = await Attendance.find(filter);
  const present = records.filter(r => r.status === "Present").length;
  const absent = records.length - present;

  let totalStudents = 0;
  if (req.user.role === "Teacher") {
    const u = await User.findById(req.user.id).select("assignedClasses");
    const cs = await ClassModel.find({ _id: { $in: u?.assignedClasses || [] } });
    totalStudents = await Student.countDocuments({
      status: "Active",
      $or: cs.map(c => ({ class: c.name, division: c.division }))
    });
  } else {
    totalStudents = await Student.countDocuments({ status: "Active" });
  }

  res.json({
    totalStudents,
    total: records.length,
    present,
    absent,
    percentage: records.length ? Number((present / records.length * 100).toFixed(2)) : 0
  });
};

exports.weekly = async (req, res) => {
  let start, end;
  try {
    start = dayStart(req.query.startDate || new Date());
    end = dayEnd(req.query.endDate || new Date());
  } catch {
    return res.status(400).json({ message: "Invalid date range." });
  }

  if (end < start) return res.status(400).json({ message: "End date must be on or after start date." });

  const filter = { date: { $gte: start, $lte: end } };

  if (req.user.role === "Teacher") {
    filter.teacherId = req.user.id;
    if (req.query.class) filter.class = req.query.class;
    if (req.query.division) filter.division = req.query.division;
  }
  if (req.user.role === "Student") {
    filter.studentId = req.user.studentRef;
  }
  if (req.query.subjectId) filter.subjectId = req.query.subjectId;

  const records = await Attendance.find(filter)
    .populate("subjectId", "name code")
    .sort({ date: 1, lectureNumber: 1 });

  const map = {};
  records.forEach(r => {
    const key = String(r.subjectId?._id || r.subjectId);
    if (!map[key]) {
      map[key] = { subject: r.subjectId, present: 0, absent: 0, total: 0, percentage: 0 };
    }
    map[key].total++;
    if (r.status === "Present") map[key].present++;
    else map[key].absent++;
  });

  Object.values(map).forEach(g => {
    g.percentage = g.total ? Number((g.present / g.total * 100).toFixed(2)) : 0;
  });

  res.json({ startDate: start, endDate: end, subjects: Object.values(map), records });
};
