const mongoose = require("mongoose");

const classSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  division: { type: String, required: true, trim: true },
  academicYear: { type: String, default: "2026-27", trim: true },
  createdAt: { type: Date, default: Date.now }
});

classSchema.index({ name: 1, division: 1 }, { unique: true });

module.exports = mongoose.model("Class", classSchema);
