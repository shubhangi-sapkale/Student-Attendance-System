const mongoose = require("mongoose");

async function connectDB() {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
  console.log("MongoDB connected");
}

module.exports = connectDB;
