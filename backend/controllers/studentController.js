const bcrypt = require("bcryptjs");
const Student = require("../models/Student");
const User = require("../models/User");
const ClassModel = require("../models/Class");
const Attendance = require("../models/Attendance");

function safeRegExp(v) {
  return String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function allowed(req, student) {
  if (req.user.role === "Admin") return true;
  if (req.user.role === "Student") return String(req.user.studentRef) === String(student._id);
  if (req.user.role !== "Teacher") return false;

  const u = await User.findById(req.user.id).select("assignedClasses");
  return !!(await ClassModel.exists({
    _id: { $in: u?.assignedClasses || [] },
    name: student.class,
    division: student.division
  }));
}

async function classExists(cls, division) {
  return !!(await ClassModel.exists({ name: cls, division }));
}

exports.list = async (req, res) => {
  const { search, class: cls, division, status } = req.query;
  const filter = {};

  if (cls) filter.class = cls;
  if (division) filter.division = division;
  if (status) filter.status = status;

  if (req.user.role === "Student") {
    filter._id = req.user.studentRef;
  }

  if (req.user.role === "Teacher") {
    const u = await User.findById(req.user.id).select("assignedClasses");
    const cs = await ClassModel.find({ _id: { $in: u?.assignedClasses || [] } });

    const classConditions = cs.map(c => ({ class: c.name, division: c.division }));
    if (!classConditions.length) return res.json([]);

    filter.$and = [{ $or: classConditions }];

    if (search) {
      const r = new RegExp(safeRegExp(search), "i");
      filter.$and.push({ $or: [{ fullName: r }, { studentId: r }] });
    }
  } else if (search) {
    const r = new RegExp(safeRegExp(search), "i");
    filter.$or = [{ fullName: r }, { studentId: r }];
  }

  res.json(await Student.find(filter).sort({ class: 1, division: 1, rollNumber: 1 }));
};

exports.getOne = async (req, res) => {
  const s = await Student.findById(req.params.id);
  if (!s) return res.status(404).json({ message: "Student not found." });
  if (!(await allowed(req, s))) {
    return res.status(403).json({ message: "You are not authorized to view this student." });
  }
  res.json(s);
};

exports.create = async (req, res) => {
  try {
    const { studentEmail, password, ...data } = req.body;

    if (!studentEmail || !password) {
      return res.status(400).json({ message: "Student login email and password are required." });
    }
    if (!(await classExists(data.class, data.division))) {
      return res.status(400).json({ message: "The selected class/division does not exist." });
    }
    if (await User.exists({ email: studentEmail.toLowerCase() })) {
      return res.status(409).json({ message: "Student email already exists." });
    }

    const student = await Student.create({
      ...data,
      email: studentEmail.toLowerCase()
    });

    const hash = await bcrypt.hash(password, 12);

    await User.create({
      fullName: student.fullName,
      email: studentEmail.toLowerCase(),
      password: hash,
      phone: data.phone || data.parentPhone,
      role: "Student",
      studentRef: student._id
    });

    res.status(201).json(student);
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "Student ID or email already exists." });
    throw e;
  }
};

exports.update = async (req, res) => {
  const { studentEmail, password, ...data } = req.body;
  const existing = await Student.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: "Student not found." });

  if (data.class || data.division) {
    const cls = data.class || existing.class;
    const div = data.division || existing.division;
    if (!(await classExists(cls, div))) {
      return res.status(400).json({ message: "The selected class/division does not exist." });
    }
  }

  if (studentEmail) {
    const currentUser = await User.findOne({ studentRef: existing._id }).select("_id");
    const conflictQuery = { email: studentEmail.toLowerCase() };
    if (currentUser) conflictQuery._id = { $ne: currentUser._id };
    if (await User.exists(conflictQuery)) {
      return res.status(409).json({ message: "Student email already exists." });
    }
  }

  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { ...data, ...(studentEmail ? { email: studentEmail.toLowerCase() } : {}) },
    { new: true, runValidators: true }
  );

  const user = await User.findOne({ studentRef: student._id });
  if (user) {
    user.fullName = student.fullName;
    if (studentEmail) user.email = studentEmail.toLowerCase();
    if (data.phone || data.parentPhone) user.phone = data.phone || data.parentPhone;
    if (password) user.password = await bcrypt.hash(password, 12);
    await user.save();
  }

  res.json(student);
};

exports.remove = async (req, res) => {
  const s = await Student.findById(req.params.id);
  if (!s) return res.status(404).json({ message: "Student not found." });

  if (await Attendance.exists({ studentId: s._id })) {
    return res.status(409).json({
      message: "Student cannot be deleted because attendance records are associated with this account."
    });
  }

  await Student.deleteOne({ _id: s._id });
  await User.deleteOne({ studentRef: s._id });
  res.json({ message: "Student and login deleted." });
};
