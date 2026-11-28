const router = require("express").Router();
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const c = require("../controllers/studentController");

router.use(auth);
router.get("/", c.list);
router.get("/:id", c.getOne);
router.post("/", role("Admin"), c.create);
router.put("/:id", role("Admin"), c.update);
router.delete("/:id", role("Admin"), c.remove);
module.exports = router;
