const router = require("express").Router();
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const c = require("../controllers/notificationController");

router.use(auth);
router.get("/", c.list);
router.get("/:studentId", c.byStudent);
router.post("/:id/retry", role("Admin", "Teacher"), c.retry);

module.exports = router;
