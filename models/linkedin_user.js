const mongoose = require("mongoose");

const linkedInUserSchema = new mongoose.Schema(
  {
    linkedinId: { type: String, unique: true },
    naam: { type: String },
    headline: { type: String },
    profileUrl: { type: String },
    email: { type: String },
    accessToken: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model("LinkedInUser", linkedInUserSchema);