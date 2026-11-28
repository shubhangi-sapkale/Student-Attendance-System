const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema({
  studentId: { type: String, required: true, unique: true, trim: true, index: true },
  fullName: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  phone: { type: String, trim: true },
  gender: { type: String, enum: ["Male", "Female", "Other"], required: true },
  dateOfBirth: { type: Date },
  class: { type: String, required: true, trim: true, index: true },
  division: { type: String, required: true, trim: true, index: true },
  rollNumber: { type: Number, required: true },
  parentName: { type: String, required: true, trim: true },
  parentPhone: { type: String, required: true, trim: true },
  parentEmail: { type: String, trim: true, lowercase: true },
  address: { type: String, trim: true },
  status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  createdAt: { type: Date, default: Date.now }
});

studentSchema.index({ class: 1, division: 1, rollNumber: 1 });
studentSchema.index({ fullName: "text", studentId: "text" });

module.exports = mongoose.model("Student", studentSchema);
