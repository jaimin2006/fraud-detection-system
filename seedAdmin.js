const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config();

const User = require("./models/User");
const connectDB = require("./config/db");

const seedAdmin = async () => {
  await connectDB();

  try {
    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: "admin" });
    if (existingAdmin) {
      console.log("✅ Admin already exists:", existingAdmin.email);
      process.exit(0);
    }

    const admin = await User.create({
      name: "System Administrator",
      email: process.env.ADMIN_EMAIL || "admin@fraudsystem.com",
      password: process.env.ADMIN_PASSWORD || "Admin@123456",
      role: "admin",
    });

    console.log("✅ Admin user created successfully!");
    console.log("📧 Email:", admin.email);
    console.log("🔑 Password:", process.env.ADMIN_PASSWORD || "Admin@123456");
    console.log("\n⚠️  Please change the admin password after first login!");

    process.exit(0);
  } catch (error) {
    console.error("❌ Seeding failed:", error.message);
    process.exit(1);
  }
};

seedAdmin();
