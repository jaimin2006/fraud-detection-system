const mongoose = require("mongoose");

const userBehaviorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Order tracking
    totalOrders: { type: Number, default: 0 },
    ordersLast10Minutes: { type: Number, default: 0 },
    lastOrderTime: { type: Date, default: null },

    // Cancellation tracking
    totalCancellations: { type: Number, default: 0 },
    cancellationsLast24Hours: { type: Number, default: 0 },
    lastCancellationTime: { type: Date, default: null },

    // Coupon tracking
    couponsUsed: [{ type: String }],
    couponUsageCount: { type: Number, default: 0 },
    uniqueCouponsUsed: { type: Number, default: 0 },

    // Refund tracking
    totalRefundRequests: { type: Number, default: 0 },
    refundRequestsLast7Days: { type: Number, default: 0 },
    lastRefundRequestTime: { type: Date, default: null },

    // Risk history
    flaggedOrdersCount: { type: Number, default: 0 },
    overallRiskLevel: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "low",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserBehavior", userBehaviorSchema);
