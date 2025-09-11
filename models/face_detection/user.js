const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  name: String,
  imagePath: String, // only registration image
  descriptors: { type: [[Number]], default: [] }, // multiple face embeddings
  logs: [
    {
      type: { type: String, enum: ["checkin", "checkout"] },
      timestamp: { type: Date, default: Date.now },
    },
  ],
});

module.exports = mongoose.model("FaceUser", userSchema);


// const mongoose = require("mongoose");

// const userSchema = new mongoose.Schema({
//   userId: { type: String, required: true, unique: true },
//   name: String,
//   imagePath: String, // store path of registered image
//   descriptor: { type: [Number], required: true }, // 128D face descriptor
//   logs: [
//     {
//       type: { type: String, enum: ["checkin", "checkout"], required: true },
//       time: { type: Date, default: Date.now },
//     },
//   ],
// });

// module.exports = mongoose.model("FaceUser", userSchema);
