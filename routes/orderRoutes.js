const express = require("express");
const router = express.Router();
const {
  createOrder,
  cancelOrder,
  getMyOrders,
  requestRefund,
} = require("../controllers/orderController");
const { protect, checkRestricted } = require("../middleware/authMiddleware");

// All order routes require authentication
router.use(protect);
router.use(checkRestricted);

router.post("/create", createOrder);
router.put("/cancel/:orderId", cancelOrder);
router.get("/my-orders", getMyOrders);
router.put("/refund/:orderId", requestRefund);

module.exports = router;
