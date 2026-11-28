const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  teacherId: { type: String, unique: true, sparse: true, trim: true },
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  phone: { type: String, trim: true },
  assignedClasses: [{ type: mongoose.Schema.Types.ObjectId, ref: "Class" }],
  role: { type: String, enum: ["Admin", "Teacher", "Student"], required: true },
  studentRef: { type: mongoose.Schema.Types.ObjectId, ref: "Student", unique: true, sparse: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: false });

module.exports = mongoose.model("User", userSchema);
