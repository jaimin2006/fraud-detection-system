const UserBehavior = require("../models/UserBehavior");
const Order = require("../models/Order");

// Risk score thresholds
const RISK_THRESHOLD = 60; // Orders above this score are flagged as suspicious

// Risk scoring rules
const RISK_RULES = {
  MULTIPLE_ORDERS_SHORT_TIME: { score: 30, label: "Multiple orders placed in a very short time" },
  HIGH_CANCELLATION_RATE: { score: 25, label: "High order cancellation rate" },
  EXCESSIVE_COUPON_USAGE: { score: 20, label: "Abnormal coupon usage detected" },
  DUPLICATE_COUPON: { score: 35, label: "Same coupon used multiple times" },
  EXCESSIVE_REFUNDS: { score: 30, label: "Excessive refund requests" },
  HIGH_ORDER_AMOUNT: { score: 15, label: "Unusually high order amount" },
  PREVIOUSLY_FLAGGED: { score: 20, label: "User has previously flagged orders" },
};

// Thresholds for triggering rules
const THRESHOLDS = {
  ORDERS_PER_10_MINUTES: 3,       // More than 3 orders in 10 mins = suspicious
  CANCELLATIONS_PER_24H: 3,       // More than 3 cancellations in 24 hrs
  COUPON_USAGE_TOTAL: 5,          // More than 5 coupons used total
  REFUNDS_PER_7_DAYS: 2,          // More than 2 refunds in 7 days
  HIGH_ORDER_AMOUNT: 10000,       // Orders above ₹10,000
};

/**
 * Calculate risk score for a new order
 * @param {Object} userId - User's MongoDB ObjectId
 * @param {Object} orderData - Order details (totalAmount, couponCode, etc.)
 * @returns {Object} { riskScore, riskFactors, isSuspicious }
 */
const calculateRiskScore = async (userId, orderData) => {
  let riskScore = 0;
  const riskFactors = [];

  // Get or create user behavior record
  let behavior = await UserBehavior.findOne({ userId });
  if (!behavior) {
    behavior = new UserBehavior({ userId });
  }

  const now = new Date();

  // ── Rule 1: Multiple orders in short time ──
  const tenMinutesAgo = new Date(now - 10 * 60 * 1000);
  const recentOrders = await Order.countDocuments({
    userId,
    createdAt: { $gte: tenMinutesAgo },
    status: { $nin: ["cancelled", "rejected"] },
  });

  if (recentOrders >= THRESHOLDS.ORDERS_PER_10_MINUTES) {
    riskScore += RISK_RULES.MULTIPLE_ORDERS_SHORT_TIME.score;
    riskFactors.push(RISK_RULES.MULTIPLE_ORDERS_SHORT_TIME.label);
  }

  // ── Rule 2: High cancellation rate in last 24 hours ──
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const recentCancellations = await Order.countDocuments({
    userId,
    status: "cancelled",
    cancelledAt: { $gte: oneDayAgo },
  });

  if (recentCancellations >= THRESHOLDS.CANCELLATIONS_PER_24H) {
    riskScore += RISK_RULES.HIGH_CANCELLATION_RATE.score;
    riskFactors.push(RISK_RULES.HIGH_CANCELLATION_RATE.label);
  }

  // ── Rule 3: Coupon abuse ──
  if (orderData.couponCode) {
    // Check if same coupon used before
    const couponUsedBefore = behavior.couponsUsed.includes(orderData.couponCode);
    if (couponUsedBefore) {
      riskScore += RISK_RULES.DUPLICATE_COUPON.score;
      riskFactors.push(RISK_RULES.DUPLICATE_COUPON.label);
    }

    // Check total coupon usage
    if (behavior.couponUsageCount >= THRESHOLDS.COUPON_USAGE_TOTAL) {
      riskScore += RISK_RULES.EXCESSIVE_COUPON_USAGE.score;
      riskFactors.push(RISK_RULES.EXCESSIVE_COUPON_USAGE.label);
    }
  }

  // ── Rule 4: Excessive refund requests ──
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const recentRefunds = await Order.countDocuments({
    userId,
    refundRequested: true,
    refundRequestedAt: { $gte: sevenDaysAgo },
  });

  if (recentRefunds >= THRESHOLDS.REFUNDS_PER_7_DAYS) {
    riskScore += RISK_RULES.EXCESSIVE_REFUNDS.score;
    riskFactors.push(RISK_RULES.EXCESSIVE_REFUNDS.label);
  }

  // ── Rule 5: High order amount ──
  if (orderData.totalAmount > THRESHOLDS.HIGH_ORDER_AMOUNT) {
    riskScore += RISK_RULES.HIGH_ORDER_AMOUNT.score;
    riskFactors.push(RISK_RULES.HIGH_ORDER_AMOUNT.label);
  }

  // ── Rule 6: Previously flagged orders ──
  if (behavior.flaggedOrdersCount > 0) {
    riskScore += RISK_RULES.PREVIOUSLY_FLAGGED.score;
    riskFactors.push(RISK_RULES.PREVIOUSLY_FLAGGED.label);
  }

  // Cap score at 100
  riskScore = Math.min(riskScore, 100);

  const isSuspicious = riskScore >= RISK_THRESHOLD;

  return { riskScore, riskFactors, isSuspicious };
};

/**
 * Update user behavior after an order is created
 */
const updateBehaviorOnOrderCreate = async (userId, orderData) => {
  const now = new Date();

  let behavior = await UserBehavior.findOne({ userId });
  if (!behavior) {
    behavior = new UserBehavior({ userId });
  }

  behavior.totalOrders += 1;
  behavior.lastOrderTime = now;

  if (orderData.couponCode) {
    behavior.couponUsageCount += 1;
    if (!behavior.couponsUsed.includes(orderData.couponCode)) {
      behavior.couponsUsed.push(orderData.couponCode);
      behavior.uniqueCouponsUsed += 1;
    }
  }

  // Update overall risk level
  const recentFlaggedOrders = await Order.countDocuments({
    userId,
    isSuspicious: true,
  });
  behavior.flaggedOrdersCount = recentFlaggedOrders;

  if (recentFlaggedOrders === 0) behavior.overallRiskLevel = "low";
  else if (recentFlaggedOrders <= 2) behavior.overallRiskLevel = "medium";
  else if (recentFlaggedOrders <= 5) behavior.overallRiskLevel = "high";
  else behavior.overallRiskLevel = "critical";

  await behavior.save();
};

/**
 * Update user behavior after an order is cancelled
 */
const updateBehaviorOnOrderCancel = async (userId) => {
  const now = new Date();

  let behavior = await UserBehavior.findOne({ userId });
  if (!behavior) {
    behavior = new UserBehavior({ userId });
  }

  behavior.totalCancellations += 1;
  behavior.lastCancellationTime = now;

  await behavior.save();
};

module.exports = {
  calculateRiskScore,
  updateBehaviorOnOrderCreate,
  updateBehaviorOnOrderCancel,
  RISK_THRESHOLD,
};
