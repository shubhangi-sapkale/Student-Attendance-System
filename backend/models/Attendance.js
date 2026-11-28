const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  lectureId: { type: mongoose.Schema.Types.ObjectId, ref: "Lecture", required: true, index: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  lectureNumber: { type: Number, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  date: { type: Date, required: true, index: true },
  status: { type: String, enum: ["Present", "Absent"], required: true },
  class: { type: String, required: true, index: true },
  division: { type: String, required: true, index: true },
  markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

//
// College attendance is lecture-based. A student can have many attendance
// records on the same day, but only one record for a particular lecture.
//
attendanceSchema.index(
  { studentId: 1, lectureId: 1, date: 1 },
  { unique: true, name: "student_lecture_date_unique" }
);
attendanceSchema.index({ date: 1, class: 1, division: 1 });

module.exports = mongoose.model("Attendance", attendanceSchema);
