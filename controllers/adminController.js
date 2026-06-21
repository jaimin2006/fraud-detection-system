const Order = require("../models/Order");
const User = require("../models/User");
const UserBehavior = require("../models/UserBehavior");

// @desc    Get all flagged/suspicious orders
// @route   GET /api/admin/fraud/orders
// @access  Admin
const getFlaggedOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    const query = { isSuspicious: true };
    if (status) query.status = status;

    const orders = await Order.find(query)
      .populate("userId", "name email isRestricted")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limit),
      data: orders,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Get all orders with risk scores
// @route   GET /api/admin/fraud/all-orders
// @access  Admin
const getAllOrdersWithRisk = async (req, res) => {
  try {
    const { minRisk = 0, page = 1, limit = 10 } = req.query;

    const orders = await Order.find({ riskScore: { $gte: parseInt(minRisk) } })
      .populate("userId", "name email isRestricted")
      .sort({ riskScore: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Order.countDocuments({ riskScore: { $gte: parseInt(minRisk) } });

    res.status(200).json({
      success: true,
      total,
      data: orders,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Approve a flagged order
// @route   PUT /api/admin/fraud/orders/:orderId/approve
// @access  Admin
const approveOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { note } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    if (!order.isSuspicious) {
      return res.status(400).json({ success: false, message: "This order is not flagged for review." });
    }

    order.status = "approved";
    order.reviewedBy = req.user._id;
    order.reviewedAt = new Date();
    order.reviewNote = note || "Approved by admin after review.";
    await order.save();

    res.status(200).json({
      success: true,
      message: "Order approved successfully.",
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Reject a flagged order
// @route   PUT /api/admin/fraud/orders/:orderId/reject
// @access  Admin
const rejectOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { note } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    order.status = "rejected";
    order.reviewedBy = req.user._id;
    order.reviewedAt = new Date();
    order.reviewNote = note || "Rejected by admin due to suspicious activity.";
    await order.save();

    res.status(200).json({
      success: true,
      message: "Order rejected successfully.",
      data: order,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Restrict a user account
// @route   PUT /api/admin/fraud/users/:userId/restrict
// @access  Admin
const restrictUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    if (user.role === "admin") {
      return res.status(403).json({ success: false, message: "Cannot restrict an admin account." });
    }

    user.isRestricted = true;
    user.restrictedReason = reason || "Account restricted due to suspicious activity.";
    user.restrictedAt = new Date();
    await user.save();

    res.status(200).json({
      success: true,
      message: `User ${user.email} has been restricted.`,
      data: {
        userId: user._id,
        email: user.email,
        isRestricted: user.isRestricted,
        restrictedReason: user.restrictedReason,
        restrictedAt: user.restrictedAt,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Unrestrict / restore a user account
// @route   PUT /api/admin/fraud/users/:userId/unrestrict
// @access  Admin
const unrestrictUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    user.isRestricted = false;
    user.restrictedReason = null;
    user.restrictedAt = null;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User ${user.email} restriction has been lifted.`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Get all users with their behavior stats
// @route   GET /api/admin/fraud/users
// @access  Admin
const getAllUsersBehavior = async (req, res) => {
  try {
    const { riskLevel, isRestricted, page = 1, limit = 10 } = req.query;

    const userQuery = { role: "user" };
    if (isRestricted !== undefined) userQuery.isRestricted = isRestricted === "true";

    const users = await User.find(userQuery)
      .select("-password")
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Attach behavior data
    const usersWithBehavior = await Promise.all(
      users.map(async (user) => {
        const behavior = await UserBehavior.findOne({ userId: user._id });
        return {
          ...user.toObject(),
          behavior: behavior || null,
        };
      })
    );

    // Filter by risk level if requested
    let filtered = usersWithBehavior;
    if (riskLevel) {
      filtered = usersWithBehavior.filter(
        (u) => u.behavior && u.behavior.overallRiskLevel === riskLevel
      );
    }

    res.status(200).json({
      success: true,
      total: filtered.length,
      data: filtered,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

// @desc    Get fraud statistics dashboard
// @route   GET /api/admin/fraud/stats
// @access  Admin
const getFraudStats = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const flaggedOrders = await Order.countDocuments({ isSuspicious: true });
    const pendingReview = await Order.countDocuments({ status: "flagged" });
    const approvedOrders = await Order.countDocuments({ status: "approved" });
    const rejectedOrders = await Order.countDocuments({ status: "rejected" });
    const restrictedUsers = await User.countDocuments({ isRestricted: true, role: "user" });

    const highRiskUsers = await UserBehavior.countDocuments({
      overallRiskLevel: { $in: ["high", "critical"] },
    });

    // Average risk score
    const riskAgg = await Order.aggregate([
      { $group: { _id: null, avgRisk: { $avg: "$riskScore" } } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalOrders,
        flaggedOrders,
        flagRate: totalOrders > 0 ? ((flaggedOrders / totalOrders) * 100).toFixed(2) + "%" : "0%",
        pendingReview,
        approvedOrders,
        rejectedOrders,
        restrictedUsers,
        highRiskUsers,
        averageRiskScore: riskAgg[0] ? riskAgg[0].avgRisk.toFixed(2) : 0,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
};

module.exports = {
  getFlaggedOrders,
  getAllOrdersWithRisk,
  approveOrder,
  rejectOrder,
  restrictUser,
  unrestrictUser,
  getAllUsersBehavior,
  getFraudStats,
};
