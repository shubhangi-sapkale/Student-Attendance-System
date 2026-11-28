const router = require("express").Router();
const auth = require("../middleware/authMiddleware");
const c = require("../controllers/attendanceController");

router.use(auth);
router.get("/today", c.dashboardToday);
router.get("/weekly", c.weekly);
module.exports = router;
