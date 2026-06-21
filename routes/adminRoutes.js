const express = require("express");
const router = express.Router();
const {
  getFlaggedOrders,
  getAllOrdersWithRisk,
  approveOrder,
  rejectOrder,
  restrictUser,
  unrestrictUser,
  getAllUsersBehavior,
  getFraudStats,
} = require("../controllers/adminController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// All admin routes require authentication + admin role
router.use(protect, adminOnly);

// Dashboard stats
router.get("/fraud/stats", getFraudStats);

// Order management
router.get("/fraud/orders", getFlaggedOrders);
router.get("/fraud/all-orders", getAllOrdersWithRisk);
router.put("/fraud/orders/:orderId/approve", approveOrder);
router.put("/fraud/orders/:orderId/reject", rejectOrder);

// User management
router.get("/fraud/users", getAllUsersBehavior);
router.put("/fraud/users/:userId/restrict", restrictUser);
router.put("/fraud/users/:userId/unrestrict", unrestrictUser);

module.exports = router;
