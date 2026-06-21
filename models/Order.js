const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: [
      {
        name: { type: String, required: true },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
      },
    ],
    totalAmount: { type: Number, required: true },
    couponCode: { type: String, default: null },
    discountApplied: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "flagged", "approved", "rejected"],
      default: "pending",
    },

    // Fraud Detection Fields
    riskScore: { type: Number, default: 0 },
    riskFactors: [{ type: String }],
    isSuspicious: { type: Boolean, default: false },

    // Admin Review Fields
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: null },

    // Cancellation
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: null },

    // Refund
    refundRequested: { type: Boolean, default: false },
    refundRequestedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
