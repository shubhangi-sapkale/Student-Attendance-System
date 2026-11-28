const router = require("express").Router();
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Lecture = require("../models/Lecture");
const Attendance = require("../models/Attendance");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

router.use(auth, role("Admin"));

router.get("/", async (req, res) => {
  const users = await User.find({ role: "Teacher" }).populate("assignedClasses");
  res.json(users);
});

router.post("/", async (req, res) => {
  const { fullName, email, password, phone, assignedClasses = [] } = req.body;
  if (!fullName || !email || !password) {
    return res.status(400).json({ message: "Full name, email and password are required." });
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: "Email already exists." });
  }

  const hash = await bcrypt.hash(password, 12);
  try {
    const teacher = await User.create({
      teacherId: `T-${Date.now().toString().slice(-6)}`,
      fullName: fullName.trim(),
      email: normalizedEmail,
      password: hash,
      phone,
      assignedClasses,
      role: "Teacher"
    });
    res.status(201).json({
      id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      phone: teacher.phone,
      assignedClasses: teacher.assignedClasses
    });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "Email or teacher ID already exists." });
    throw e;
  }
});

router.put("/:id", async (req, res) => {
  const data = {
    fullName: req.body.fullName,
    email: req.body.email?.toLowerCase().trim(),
    phone: req.body.phone,
    assignedClasses: req.body.assignedClasses || []
  };
  if (!data.fullName || !data.email) {
    return res.status(400).json({ message: "Full name and email are required." });
  }

  if (await User.exists({ email: data.email, _id: { $ne: req.params.id } })) {
    return res.status(409).json({ message: "Email already exists." });
  }

  if (req.body.password) data.password = await bcrypt.hash(req.body.password, 12);

  try {
    const teacher = await User.findOneAndUpdate(
      { _id: req.params.id, role: "Teacher" },
      data,
      { new: true, runValidators: true }
    );
    if (!teacher) return res.status(404).json({ message: "Teacher not found." });
    res.json({
      id: teacher._id,
      fullName: teacher.fullName,
      email: teacher.email,
      phone: teacher.phone,
      assignedClasses: teacher.assignedClasses
    });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ message: "Email already exists." });
    throw e;
  }
});

router.delete("/:id", async (req, res) => {
  const teacher = await User.findOne({ _id: req.params.id, role: "Teacher" });
  if (!teacher) return res.status(404).json({ message: "Teacher not found." });

  if (await Lecture.exists({ teacherId: teacher._id }) ||
      await Attendance.exists({ teacherId: teacher._id })) {
    return res.status(409).json({
      message: "Faculty cannot be deleted because lectures or attendance records are associated with this account."
    });
  }

  await teacher.deleteOne();
  res.json({ message: "Faculty deleted." });
});

module.exports = router;
