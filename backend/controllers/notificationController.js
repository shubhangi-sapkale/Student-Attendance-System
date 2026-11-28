const Notification = require("../models/Notification");
const Student = require("../models/Student");
const Attendance = require("../models/Attendance");
const User = require("../models/User");
const ClassModel = require("../models/Class");
const Subject = require("../models/Subject");
const { sendAbsentNotification } = require("../services/notificationService");

async function canAccessStudent(req, student) {
  if (req.user.role === "Admin") return true;
  if (req.user.role === "Student") return String(req.user.studentRef) === String(student._id);
  if (req.user.role === "Teacher") {
    const u = await User.findById(req.user.id).select("assignedClasses");
    return !!(await ClassModel.exists({
      _id: { $in: u?.assignedClasses || [] },
      name: student.class,
      division: student.division
    }));
  }
  return false;
}

exports.list = async (req, res) => {
  let filter = {};

  if (req.user.role === "Student") {
    filter.studentId = req.user.studentRef;
  } else if (req.user.role === "Teacher") {
    const u = await User.findById(req.user.id).select("assignedClasses");
    const classes = await ClassModel.find({ _id: { $in: u?.assignedClasses || [] } });
    const pairs = classes.map(c => ({ class: c.name, division: c.division }));

    const students = pairs.length
      ? await Student.find({ $or: pairs }).select("_id")
      : [];
    filter.studentId = { $in: students.map(s => s._id) };
  }

  const notifications = await Notification.find(filter)
    .populate("studentId", "studentId fullName class division")
    .populate({
      path: "attendanceId",
      select: "date status subjectId lectureNumber startTime endTime teacherId",
      populate: { path: "subjectId", select: "name code" }
    })
    .sort({ createdAt: -1 })
    .limit(500);

  res.json(notifications);
};

exports.byStudent = async (req, res) => {
  const student = await Student.findById(req.params.studentId);
  if (!student) return res.status(404).json({ message: "Student not found." });
  if (!(await canAccessStudent(req, student))) {
    return res.status(403).json({ message: "You are not authorized to view these notifications." });
  }

  const notifications = await Notification.find({ studentId: student._id })
    .populate({
      path: "attendanceId",
      select: "date status subjectId lectureNumber startTime endTime",
      populate: { path: "subjectId", select: "name code" }
    })
    .sort({ createdAt: -1 });

  res.json(notifications);
};

exports.retry = async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) return res.status(404).json({ message: "Notification not found." });
  if (notification.status === "success") {
    return res.status(409).json({ message: "This notification was already sent successfully." });
  }

  const attendance = await Attendance.findById(notification.attendanceId);
  if (!attendance) return res.status(404).json({ message: "Attendance record not found." });

  const student = await Student.findById(attendance.studentId);
  if (!student) return res.status(404).json({ message: "Student not found." });

  if (!(await canAccessStudent(req, student))) {
    return res.status(403).json({ message: "You are not authorized to retry this notification." });
  }

  const subject = await Subject.findById(attendance.subjectId).select("name code");
  const result = await sendAbsentNotification({
    student,
    date: attendance.date,
    subject,
    lectureNumber: attendance.lectureNumber,
    startTime: attendance.startTime,
    endTime: attendance.endTime
  });

  notification.status = result.success ? "success" : "failed";
  notification.providerMessageId = result.providerMessageId;
  notification.sentAt = result.sentAt;
  notification.message = result.message;
  notification.errorMessage = result.errorMessage;
  await notification.save();

  res.json({
    message: result.success ? "Notification sent successfully." : "Notification retry failed.",
    notification
  });
};
