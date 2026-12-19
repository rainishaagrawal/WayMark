import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import User from "../models/User.js";
import { USER_ROLES } from "../constants.js";

const parseArg = (flag) => {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1].trim() : "";
};

const email = (parseArg("--email") || process.env.ADMIN_EMAIL || "").toLowerCase();
const password = parseArg("--password") || process.env.ADMIN_PASSWORD || "";
const name = parseArg("--name") || process.env.ADMIN_NAME || "WayMark Admin";

if (!email || !password) {
  console.error("Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin");
  console.error("   or: node src/scripts/seedAdmin.js --email <email> --password <password> [--name <name>]");
  process.exit(1);
}

if (password.length < 8) {
  console.error("Admin password must be at least 8 characters long.");
  process.exit(1);
}

await connectDB();

let user = await User.findOne({ email });
if (user) {
  user.role = USER_ROLES.ADMIN;
  user.isActive = true;
  user.password = password;
  if (name) user.name = name;
  await user.save();
  console.log(`✅ Updated existing user ${email} as ADMIN.`);
} else {
  await User.create({
    name,
    email,
    password,
    role: USER_ROLES.ADMIN,
    isActive: true,
    hasCreatedFirstTrip: true,
  });
  console.log(`✅ Created ADMIN account for ${email}.`);
}

await mongoose.disconnect();
