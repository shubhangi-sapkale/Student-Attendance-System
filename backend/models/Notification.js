const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
  attendanceId: { type: mongoose.Schema.Types.ObjectId, ref: "Attendance", required: true, unique: true },
  parentPhone: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ["success", "failed"], required: true },
  providerMessageId: { type: String },
  sentAt: { type: Date },
  errorMessage: { type: String },
  createdAt: { type: Date, default: Date.now }
});

notificationSchema.index({ studentId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
