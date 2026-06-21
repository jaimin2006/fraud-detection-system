const Order = require("../models/Order");
const {
  calculateRiskScore,
  updateBehaviorOnOrderCreate,
  updateBehaviorOnOrderCancel,
} = require("../middleware/fraudEngine");

// @desc    Create a new order
// @route   POST /api/orders/create
// @access  Private
const createOrder = async (req, res) => {
  try {
    const { items, couponCode, discountApplied } = req.body;
    const userId = req.user._id;

    // Validate items
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Order must have at least one item." });
    }

    // Calculate total amount
    const totalAmount = items.reduce((sum, item) => {
      return sum + item.price * item.quantity;
    }, 0);

    const finalAmount = totalAmount - (discountApplied || 0);

    // ── Fraud Detection ──
    const { riskScore, riskFactors, isSuspicious } = await calculateRiskScore(userId, {
      totalAmount: finalAmount,
      couponCode,
    });

    // Create order
    const order = await Order.create({
      userId,
      items,
      totalAmount: finalAmount,
      couponCode: couponCode || null,
      discountApplied: discountApplied || 0,
      riskScore,
      riskFactors,
      isSuspicious,
      status: isSuspicious ? "flagged" : "confirmed",
    });

    // Update behavior tracking
    await updateBehaviorOnOrderCreate(userId, { couponCode });

    const responseMessage = isSuspicious
      ? "Order placed but flagged for review due to suspicious activity."
      : "Order placed successfully.";

    res.status(201).json({
      success: true,
      message: responseMessage,
      data: {
        orderId: order._id,
        status: order.status,
        totalAmount: order.totalAmount,
        riskScore: order.riskScore,
        isSuspicious: order.isSuspicious,
        riskFactors: isSuspicious ? order.riskFactors : [],
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Cancel an order
// @route   PUT /api/orders/cancel/:orderId
// @access  Private
const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;
    const userId = req.user._id;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    // Check ownership
    if (order.userId.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "You can only cancel your own orders." });
    }

    // Check if already cancelled or finalized
    if (["cancelled", "rejected"].includes(order.status)) {
      return res.status(400).json({ success: false, message: `Order is already ${order.status}.` });
    }

    // Update order status
    order.status = "cancelled";
    order.cancelledAt = new Date();
    order.cancellationReason = reason || "No reason provided";
    await order.save();

    // Update behavior tracking
    await updateBehaviorOnOrderCancel(userId);

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
      data: {
        orderId: order._id,
        status: order.status,
        cancelledAt: order.cancelledAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Get user's own orders
// @route   GET /api/orders/my-orders
// @access  Private
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Request refund for an order
// @route   PUT /api/orders/refund/:orderId
// @access  Private
const requestRefund = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user._id;

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    if (order.userId.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, message: "Unauthorized." });
    }

    if (order.refundRequested) {
      return res.status(400).json({ success: false, message: "Refund already requested for this order." });
    }

    order.refundRequested = true;
    order.refundRequestedAt = new Date();
    await order.save();

    res.status(200).json({
      success: true,
      message: "Refund request submitted successfully.",
      data: { orderId: order._id, refundRequestedAt: order.refundRequestedAt },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

module.exports = { createOrder, cancelOrder, getMyOrders, requestRefund };
