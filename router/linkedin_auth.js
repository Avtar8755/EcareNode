const express = require("express");
const axios = require("axios");
const router = express.Router();
const LinkedInUser = require("../models/linkedin_user");

const CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
const CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;
const REDIRECT_URI = process.env.LINKEDIN_REDIRECT_URI;
const SCOPES = "openid profile email w_member_social r_basicprofile";
//const SCOPES = "openid profile email w_member_social";

// ── GET /auth/linkedin — LinkedIn login shuru karo ───────────────────────────
router.get("/linkedin", (req, res) => {
  const authUrl =
    `https://www.linkedin.com/oauth/v2/authorization` +
    `?response_type=code` +
    `&client_id=${CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&scope=${encodeURIComponent(SCOPES)}`;

  res.redirect(authUrl);
});

// ── GET /auth/linkedin/callback — LinkedIn yahan redirect karega ─────────────
router.get("/linkedin/callback", async (req, res) => {
  const { code, error } = req.query;

  if (error) {
    return res.status(400).json({ success: false, message: error });
  }

  try {
    // Step 1: Code se Access Token lo
    const tokenRes = await axios.post(
      "https://www.linkedin.com/oauth/v2/accessToken",
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const accessToken = tokenRes.data.access_token;

    // Step 2: Access Token se profile info lo
    const profileRes = await axios.get("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const profile = profileRes.data;

    // Step 3: MongoDB mein save karo
    const user = await LinkedInUser.findOneAndUpdate(
      { linkedinId: profile.sub },
      {
        linkedinId: profile.sub,
        naam: profile.name,
        email: profile.email || null,
        headline: profile.headline || null,
        profileUrl: `https://www.linkedin.com/in/${profile.sub}`,
        accessToken,
      },
      { upsert: true, new: true }
    );

    console.log(`✅ LinkedIn User saved: ${user.naam}`);

    // Step 4: Success response
    return res.status(200).json({
      success: true,
      message: "LinkedIn login successful",
      data: {
        naam: user.naam,
        email: user.email,
        headline: user.headline,
        profileUrl: user.profileUrl,
      },
    });
  } catch (err) {
    console.error("❌ LinkedIn callback error:", err.response?.data || err.message);
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// ── GET /auth/linkedin/users — Saved users dekho ────────────────────────────
router.get("/linkedin/users", async (req, res) => {
  try {
    const users = await LinkedInUser.find();
    res.json({ success: true, total: users.length, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;