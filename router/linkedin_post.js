const express = require("express");
const axios = require("axios");
const router = express.Router();
const mongoose = require("mongoose");

const postEngagementSchema = new mongoose.Schema(
  {
    postUrn: { type: String },
    actionType: { type: String, enum: ["like", "comment"] },
    personName: { type: String },
    personLinkedInId: { type: String },
    personProfileUrl: { type: String },
    commentText: { type: String, default: null },
  },
  { timestamps: true }
);

postEngagementSchema.index(
  { postUrn: 1, personLinkedInId: 1, actionType: 1 },
  { unique: true }
);

const PostEngagement =
  mongoose.models.PostEngagement ||
  mongoose.model("PostEngagement", postEngagementSchema);

const liHeaders = () => ({
  Authorization: `Bearer ${process.env.LINKEDIN_ACCESS_TOKEN}`,
  "X-Restli-Protocol-Version": "2.0.0",
  "LinkedIn-Version": "202304",
});

const POST_URN = "urn:li:activity:7439943643840540672";

// ── GET /linkedin/post-stats ──────────────────────────────────────────────────
router.get("/post-stats", async (req, res) => {
  try {
    const encoded = encodeURIComponent(POST_URN);

    const likeRes = await axios.get(
      `https://api.linkedin.com/v2/reactions/${encoded}`,
      {
        headers: liHeaders(),
        params: { count: 1 },
      }
    );

    const commentRes = await axios.get(`https://api.linkedin.com/v2/comments`, {
      headers: liHeaders(),
      params: {
        q: "comments",
        objectUrn: POST_URN,
        count: 1,
      },
    });

    res.json({
      success: true,
      data: {
        postUrn: POST_URN,
        postUrl: "https://www.linkedin.com/posts/amy-softech-pvt-ltd_microsoftdynamics365-businesscentral-erp-activity-7439943643840540672-c-yt",
        totalLikes: likeRes.data?.paging?.total || 0,
        totalComments: commentRes.data?.paging?.total || 0,
      },
    });
  } catch (err) {
    console.error("❌ Error:", err.response?.data || err.message);
    res.status(500).json({
      success: false,
      message: err.message,
      detail: err.response?.data,
    });
  }
});

// ── GET /linkedin/post-comments-list ─────────────────────────────────────────
router.get("/post-comments-list", async (req, res) => {
  try {
    const commentRes = await axios.get(`https://api.linkedin.com/v2/comments`, {
      headers: liHeaders(),
      params: {
        q: "comments",
        objectUrn: POST_URN,
        count: 50,
      },
    });

    const comments = commentRes.data?.elements || [];
    const result = comments.map((c) => ({
      commentText: c.message?.text || "",
      commentedAt: c.created?.time
        ? new Date(c.created.time).toLocaleString()
        : null,
      actorUrn: c.actor || null,
    }));

    res.json({ success: true, total: result.length, data: result });
  } catch (err) {
    console.error("❌ Error:", err.response?.data || err.message);
    res.status(500).json({
      success: false,
      message: err.message,
      detail: err.response?.data,
    });
  }
});

// ── GET /linkedin/all-engagement ──────────────────────────────────────────────
router.get("/all-engagement", async (req, res) => {
  try {
    const data = await PostEngagement.find().sort({ createdAt: -1 });
    res.json({ success: true, total: data.length, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;