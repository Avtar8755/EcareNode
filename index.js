const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const allRoutes = require('./router/main_route');
const connectDataBase = require('./config/dbconfig');
const seedRolesAndPermissions = require('./seed/seedRolesPermissions');
const Appointment = require('./models/doctor/appoinments_model')
const AppointmentPrescription = require('./models/patient_nurse/appointment_prescription_model')
const { sendEmail } = require('./utlis/send_email')
const User = require('./models/users/users_model')
const path = require('path');
const axios = require('axios');
require('dotenv').config();
const multer = require('multer');
const FormData = require('form-data');
const fs = require('fs');

const upload = multer({ dest: 'uploads/linkedin/' });

const http = require('http');
const { Server } = require('socket.io');
const logger = require("./utlis/logger");

const ChatMessage = require('./models/chat_process/chat_message');
const ChatRoom = require('./models/chat_process/ChatRoom');

const app = express();
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const server = http.createServer(app);


const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});


connectDataBase().then(seedRolesAndPermissions);


app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(allRoutes);

const PORT = process.env.PORT || 9027;

const onlineUsers = new Map();
io.on("connection", (socket) => {
  console.log("🟢 User connected:", socket.id);
  logger.info(`🟢 User connected: ${socket.id}`);

  socket.on("joinRoom", (room_id) => {
    socket.join(room_id);
    console.log(`✅ ${socket.id} joined room ${room_id}`);
    logger.info(`✅ ${socket.id} joined room ${room_id}`);
  });

  socket.on("sendMessage", async (data) => {
    try {
      const { room_id, sender_id, receiver_id = null, message, message_type = "text", file_url } = data;

      // Save the message
      const newMessage = await ChatMessage.create({
        room_id,
        sender_id,
        message,
        message_type,
        file_url,
      });

      // ✅ Populate user info (name, role, certificate etc.)
      const populatedMessage = await ChatMessage.findById(newMessage._id)
        .populate("sender_id", "name role certificate");

      // Update last message in ChatRoom
      await ChatRoom.updateOne(
        { room_id },
        { last_message: message, updatedAt: new Date() }
      );

      // ✅ Emit to all room users with sender info
      io.to(room_id).emit("receiveMessage", populatedMessage);
      io.emit("new_message", populatedMessage); // Global notification

      console.log(`💬 Message sent in room ${room_id}: ${message}`);
      logger.info(`💬 Message sent in room ${room_id}: ${message}`);
    } catch (err) {
      console.error("❌ Error in sendMessage:", err);
      logger.error(`❌ Error in sendMessage: ${err.message}`);
    }
  });


  // socket.on("sendMessage", async (data) => {
  //   try {
  //     const { room_id, sender_id, message, message_type = "text", file_url } = data;

  //     // Save message in DB
  //     const newMessage = await ChatMessage.create({
  //       room_id,
  //       sender_id,
  //       message,
  //       message_type,
  //       file_url,
  //     });

  //     // Update last message in room
  //     await ChatRoom.updateOne(
  //       { room_id },
  //       { last_message: message, updatedAt: new Date() }
  //     );

  //     // Send message to all room members
  //     io.to(room_id).emit("receiveMessage", newMessage);

  //     console.log(`💬 Message sent in room ${room_id}: ${message}`);
  //   } catch (err) {
  //     console.error("❌ Error in sendMessage:", err);
  //   }
  // });

  socket.on("disconnect", () => {
    console.log("🔴 User disconnected:", socket.id);
    logger.info(`🔴 User disconnected: ${socket.id}`);
  });
});

// 🔑 YOUR CONFIG
const VERIFY_TOKEN = "my_verify_token_123";
const ACCESS_TOKEN = "EAAR0kZBqr64gBRNRyi2lJdZCvdW2Qv3wKq1bbX7ZBy5sacm9gUkLemJ5VPjkI1PKESKJZBAYz01feyl6ZCtfYQ5hyRPA9X4GzJ3mCMi7Id9LeH0qXQi6tYYicxnhPliY0B3qsYYb6jS6OvXmpnvyNtkDG68LE3zEmDJZCDFuVaGxGKS3SjCbiXscukecbgbG8E38gnDu7ZAu2iwgEZAxfLJd2aunZBYitBN8ngZCV8EwmZBRnIUNs8uInettTxAkBdzRCZAaEbrtIZCwkclGDECpxX8fS";
const PHONE_NUMBER_ID = "965465129992575";
const otpStore = {};
// { phone: { otp, expiresAt, verified } }

// 🧠 Temporary user state (use DB in production)
const userState = {};

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ================================
// ✅ WEBHOOK VERIFICATION (GET)
// ================================
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token === VERIFY_TOKEN) {
    console.log("✅ Webhook verified");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// ================================
// ✅ RECEIVE MESSAGE (POST)
// ================================
app.post('/webhook', async (req, res) => {
  console.log(" Webhook HIT:", new Date().toISOString());

  try {
    const body = req.body;

    const value = body.entry?.[0]?.changes?.[0]?.value;
    const message = value?.messages?.[0];
    const contact = value?.contacts?.[0];

    if (!message) return res.sendStatus(200);

    const from = message.from;
    const name = contact?.profile?.name || "User";

    let userInput = '';

    //  TEXT MESSAGE
    if (message.type === "text") {
      userInput = message.text.body.toLowerCase();
    }

    //  BUTTON CLICK
    if (message.type === "interactive") {
      userInput =
        message.interactive.button_reply?.id ||
        message.interactive.list_reply?.id;
    }

    console.log(`👤 ${name}  ${from}:`, userInput);

    // 👉 Handle chatbot
    await handleMessage(from, userInput);

  } catch (error) {
    console.error(" Error:", error.message);
  }

  res.sendStatus(200);
});

// ================================
//  CHATBOT LOGIC
// ================================
async function handleMessage(from, input) {

  const user = await User.findOne({ phone: from });

  console.log("User:", user?.name, "| State:", userState[from], "| Input:", input);

  // ================================
  // ✅ STEP 1: OTP VERIFY (FIRST PRIORITY)
  // ================================
  if (userState[from] === "WAITING_FOR_OTP") {

    if (!user || !user.resetOtp) {
      return sendTextMessage(from, "❌ OTP not found. Type Hi again.");
    }

    if (new Date() > user.resetOtpExpire) {
      user.resetOtp = null;
      user.resetOtpExpire = null;
      await user.save();

      userState[from] = null;

      return sendTextMessage(from, "⏰ OTP expired. Type Hi again.");
    }

    if (user.resetOtp !== input) {
      return sendTextMessage(from, "❌ Invalid OTP");
    }

    // ✅ VERIFIED
    user.resetOtp = null;
    user.resetOtpExpire = null;
    await user.save();

    userState[from] = "VERIFIED";

    return sendMenu(from, user.name || "User");
  }

  // ================================
  // ✅ STEP 2: HI → SEND OTP
  // ================================
  if (input === "hi" || input === "hello") {

    if (!user) {
      return sendTextMessage(from, "❌ User not found");
    }

    const otp = generateOTP();

    user.resetOtp = otp;
    user.resetOtpExpire = new Date(Date.now() + 5 * 60 * 1000);
    await user.save();

    console.log("📧 OTP:", otp);

    sendEmail(
      user.email,
      null,
      "Your OTP Code",
      `Your OTP is ${otp}`,
      `<h3>Your OTP is: ${otp}</h3>`
    );

    userState[from] = "WAITING_FOR_OTP";

    return sendTextMessage(from, `🔐 OTP sent to your email\nEnter OTP to continue`);
  }

  // ================================
  // 🔐 STEP 3: PROTECT AFTER OTP
  // ================================
  if (userState[from] !== "VERIFIED") {
    return sendTextMessage(from, "🔐 Please type *Hi* and verify OTP first");
  }

  // ================================
  // ✅ STEP 4: FEATURES
  // ================================

  if (input === "Todays_Appointment") {

    const today = new Date().toISOString().split("T")[0];

    const appointment = await Appointment.findOne({
      patient_id: user._id,
      appointmentDate: today
    }).populate("doctor_id", "name");

    if (!appointment) {
      return sendTextMessage(from, "❌ No appointment found for today");
    }

    return sendTextMessage(from, `📅 Today's Appointment:

👨‍⚕ Doctor: ${appointment.doctor_id?.name || "N/A"}
🕒 Time: ${appointment.timeSlot || "N/A"}
📆 Date: ${appointment.appointmentDate || "N/A"}
📌 Status: ${appointment.status || "N/A"}`);
  }

  if (input === "LAST_APPOINTMENTS") {

    const lastAppointment = await Appointment.findOne({
      patient_id: user._id,
      appointmentDate: { $lt: new Date().toLocaleDateString("en-CA") }
    })
      .sort({ appointmentDate: -1 })
      .populate("doctor_id", "name");

    if (!lastAppointment) {
      return sendTextMessage(from, "❌ No previous appointments found");
    }

    return sendTextMessage(from, `📅 Last Appointment:

👨‍⚕ Doctor: ${lastAppointment.doctor_id?.name || "N/A"}
🕒 Time: ${lastAppointment.timeSlot || "N/A"}
📆 Date: ${lastAppointment.appointmentDate || "N/A"}
📌 Status: ${lastAppointment.status || "N/A"}`);
  }

  if (input === "PRESCRIPTIONS") {

    const lastAppointment = await Appointment.findOne({
      patient_id: user._id,
      status: "Completed"
    }).sort({ appointmentDate: -1 });

    if (!lastAppointment) {
      return sendTextMessage(from, "❌ No completed appointment found");
    }

    const prescription = await AppointmentPrescription.findOne({
      appointmentId: lastAppointment._id
    }).populate("doctorId", "name");

    if (!prescription) {
      return sendTextMessage(from, "❌ No prescription found");
    }

    const imageUrl = prescription.prescriptionImage
      ? `${process.env.BASE_URL}${prescription.prescriptionImage}`
      : null;

    const caption = `💊 Last Prescription

👨‍⚕ Doctor: ${prescription.doctorId?.name || "N/A"}
📅 Date: ${lastAppointment.appointmentDate}
`;

    if (imageUrl) {
      return sendImageMessage(from, imageUrl, caption);
    }

    return sendTextMessage(from, caption);
  }

  // ================================
  // DEFAULT
  // ================================
  return sendTextMessage(from, "👋 Type *Hi* to start");
}
// async function handleMessage(from, input) {
//   let reply = "";

//   const check_user = await User.findOne({ phone: from });
//   console.log("User name:", check_user?.name);
//   // 👉 START MENU
//   if (!userState[from]) {
//     // if (input === "hi" || input === "hello") {
//     //   return sendMenu(from, check_user?.name || "User");
//     // }
//     if (!userState[from]) {

//   if (input === "hi" || input === "hello") {

//     const user = await User.findOne({ phone: from });

//     if (!user) {
//         return sendTextMessage(from, "❌ User not found");
//     }

//     const otp = Math.floor(100000 + Math.random() * 900000).toString();

//     // ✅ Save OTP in DB
//     user.resetOtp = otp;
//     user.resetOtpExpire = new Date(Date.now() + 5 * 60 * 1000); // 5 min

//     await user.save();

//     console.log("📧 OTP:", otp);

//     // ✅ Send Email
//     await sendEmail(
//         user.email,
//         null,
//         "Your OTP Code",
//         `Your OTP is ${otp}`,
//         `<h3>Your OTP is: ${otp}</h3>`
//     );

//     userState[from] = "WAITING_FOR_OTP";

//     return sendTextMessage(
//         from,
//         `🔐 OTP sent to your email (${user.email})\nEnter OTP to continue`
//     );
// }
// }

// if (userState[from] === "WAITING_FOR_OTP") {

//     const user = await User.findOne({ phone: from });

//     if (!user || !user.resetOtp) {
//         return sendTextMessage(from, "❌ OTP not found. Type Hi again.");
//     }

//     if (new Date() > user.resetOtpExpire) {
//         user.resetOtp = null;
//         user.resetOtpExpire = null;
//         await user.save();

//         userState[from] = null;

//         return sendTextMessage(from, "⏰ OTP expired. Type Hi again.");
//     }

//     if (user.resetOtp !== input) {
//         return sendTextMessage(from, "❌ Invalid OTP");
//     }

//     // ✅ VERIFIED
//     user.resetOtp = null;
//     user.resetOtpExpire = null;
//     await user.save();

//     userState[from] = "VERIFIED";

//     // 🔥 IMPORTANT: return here
//     return sendMenu(from, user.name || "User");
// }

//     if (input === "Todays_Appointment") {

//       const user = await User.findOne({ phone: from });

//       if (!user) {
//         return sendTextMessage(from, "❌ User not found");
//       }

//       const today = new Date().toISOString().split("T")[0];

//       const appointment = await Appointment.findOne({
//         patient_id: user._id,
//         appointmentDate: today
//       }).populate("doctor_id", "name");

//       console.log("Today date:", today);
//       console.log("Today appointment:", appointment);

//       if (!appointment) {
//         return sendTextMessage(from, "❌ No appointment found for today");
//       }

//       const reply = `📅 Today's Appointment:

// 👨‍⚕ Doctor: ${appointment.doctor_id?.name || "N/A"}
// 🕒 Time: ${appointment.timeSlot || "N/A"}
// 📆 Date: ${appointment.appointmentDate || "N/A"}
// 📌 Status: ${appointment.status || "N/A"}
// `;

//       return sendTextMessage(from, reply);
//     }
//     else if (input === "LAST_APPOINTMENTS") {

//       const user = await User.findOne({ phone: from });

//       if (!user) {
//         return sendTextMessage(from, "❌ User not found");
//       }

//       const today = new Date().toLocaleDateString("en-CA"); // ✅ safe for India

//       const lastAppointment = await Appointment.findOne({
//         patient_id: user._id,
//         appointmentDate: { $lt: today }   // 🔥 only past appointments
//       })
//         .sort({ appointmentDate: -1 })        // 🔥 latest first
//         .populate("doctor_id", "name");

//       console.log("Last appointment:", lastAppointment);

//       if (!lastAppointment) {
//         return sendTextMessage(from, "❌ No previous appointments found");
//       }

//       const reply = `📅 Last Appointment:

// 👨‍⚕ Doctor: ${lastAppointment.doctor_id?.name || "N/A"}
// 🕒 Time: ${lastAppointment.timeSlot || "N/A"}
// 📆 Date: ${lastAppointment.appointmentDate || "N/A"}
// 📌 Status: ${lastAppointment.status || "N/A"}
// `;

//       return sendTextMessage(from, reply);
//     }
//     else if (input === "PRESCRIPTIONS") {

//       const user = await User.findOne({ phone: from });

//       if (!user) {
//         return sendTextMessage(from, "❌ User not found");
//       }

//       // ✅ Step 1: Last completed appointment
//       const lastAppointment = await Appointment.findOne({
//         patient_id: user._id,
//         status: "Completed"
//       }).sort({ appointmentDate: -1 });

//       if (!lastAppointment) {
//         return sendTextMessage(from, "❌ No completed appointment found");
//       }

//       console.log("📅 Last Appointment ID:", lastAppointment._id);

//       // ✅ Step 2: Prescription from that appointment
//       const prescription = await AppointmentPrescription.findOne({
//         appointmentId: lastAppointment._id
//       })
//         .populate("doctorId", "name");

//       if (!prescription) {
//         return sendTextMessage(from, "❌ No prescription found");
//       }

//       const baseUrl = process.env.BASE_URL;

//       const imageUrl = prescription.prescriptionImage
//         ? `${baseUrl}${prescription.prescriptionImage}`
//         : null;

//       // 🔥 DEBUG
//       console.log("🖼 Raw Image Path:", prescription.prescriptionImage);
//       console.log("🌐 Final Image URL:", imageUrl);

//       const caption = `💊 Last Prescription

// 👨‍⚕ Doctor: ${prescription.doctorId?.name || "N/A"}
// 📅 Date: ${lastAppointment.appointmentDate || "N/A"}
// 🕒 Time: ${lastAppointment.timeSlot || "N/A"}
// 📌 Status: ${lastAppointment.status || "N/A"}
// `;

//       // ✅ Send Image
//       if (imageUrl) {
//         return sendImageMessage(from, imageUrl, caption);
//       }

//       return sendTextMessage(from, caption);
//     }

//     else {
//       reply = "👋 Type *Hi* to start.";
//     }
//   }

//   // 👉 Todays Appointment FLOW
//   else if (userState[from] === "Todays_Appointment") {
//     console.log("📌 Ticket:", input);

//     userState[from] = null;

//     reply = "✅ Your ticket has been created successfully!";
//   }

//   await sendTextMessage(from, reply);
// }

// ================================
// 📤 SEND TEXT MESSAGE
// ================================
async function sendTextMessage(to, message) {

  try {
    const response = await axios.post(
      `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: to,
        text: { body: message }
      },
      {
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );
    console.log("Number" + to);
    console.log("✅ MESSAGE SENT SUCCESSFULLY");
    console.log("📤 Status:", response.status);
    console.log("📤 Response:", JSON.stringify(response.data, null, 2));

  } catch (error) {
    console.log(" MESSAGE FAILED");

    if (error.response) {
      console.log(" Status:", error.response.status);
      console.log(" Error Data:", JSON.stringify(error.response.data, null, 2));
    } else {
      console.log(" Error:", error.message);
    }
  }
}

// ================================
// 🔘 SEND BUTTON MENU
// ================================
async function sendMenu(to, name) {

  try {
    const response = await axios.post(
      `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: to,
        type: "interactive",
        interactive: {
          type: "button",
          body: {
            text: `👋 Welcome ${name} !\nPlease choose an option:`
          },
          action: {
            buttons: [
              {
                type: "reply",
                reply: {
                  id: "Todays_Appointment",
                  title: "Todays Appointment"
                }
              },
              {
                type: "reply",
                reply: {
                  id: "PRESCRIPTIONS",
                  title: "Prescriptions"
                }
              },
              {
                type: "reply",
                reply: {
                  id: "LAST_APPOINTMENTS",
                  title: "Last Appointments"
                }
              }
            ]
          }
        }
      },
      {
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log("✅ MENU SENT");
    console.log("📤 Status:", response.status);
    console.log("📤 Response:", JSON.stringify(response.data, null, 2));

  } catch (error) {
    console.log(" MENU FAILED");

    if (error.response) {
      console.log(" Status:", error.response.status);
      console.log(" Error Data:", JSON.stringify(error.response.data, null, 2));
    } else {
      console.log(" Error:", error.message);
    }
  }
}

async function sendImageMessage(to, imageUrl, caption = "") {
  try {
    const response = await axios.post(
      `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: to,
        type: "image",
        image: {
          link: imageUrl,
          caption: caption
        }
      },
      {
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log("✅ IMAGE SENT");
    console.log("📤 Status:", response.status);

  } catch (error) {
    console.log("❌ IMAGE SEND FAILED");
    console.log(error.response?.data || error.message);
  }
}

app.post("/linkedin/token", async (req, res) => {
  const { code } = req.body;

  console.log("📦 Code received:", code);

  try {
    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: "http://10.10.10.21:9087/linkedin/callback",
      client_id: "86lqmcker30yzn",
      client_secret: "WPL_AP1.WPhVmq7EDGCzn5jR.t4F0+w==",
    });

    console.log("🔄 Fetching token from LinkedIn...");

    const tokenRes = await axios.post(
      "https://www.linkedin.com/oauth/v2/accessToken",
      params.toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    console.log("✅ Token received:", tokenRes.data);

    const access_token = tokenRes.data.access_token;

    const userRes = await axios.get("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    console.log("✅ User info:", userRes.data);

    res.json({
      access_token,
      userId: userRes.data.sub,
      name: userRes.data.name,
    });

  } catch (error) {
    console.error("❌ LinkedIn Token Error:", error.response?.data || error.message);
    res.status(500).json({ error: error.response?.data || error.message });
  }
});

app.post("/linkedin/post", upload.single("media"), async (req, res) => {
  const { text, mediaType  } = req.body;
  const mediaFile = req.file;

  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const author = `urn:li:organization:${process.env.LINKEDIN_ORG_ID}`;

  console.log("📤 Posting to Company Page:", process.env.LINKEDIN_ORG_ID);
  console.log("📝 Text:", text);
  console.log("📝 Token:", token);

  const linkedinHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-Restli-Protocol-Version": "2.0.0",
  };

  try {

    // CASE 1: Text only
    if (!mediaFile) {
      const response = await axios.post(
        "https://api.linkedin.com/v2/ugcPosts",
        {
          author,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text },
              shareMediaCategory: "NONE",
            },
          },
          visibility: {
            "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
          },
        },
        { headers: linkedinHeaders }
      );
      console.log("✅ Text post successful");
      return res.json({ success: true, data: response.data });
    }

    // CASE 2: Image
    if (mediaType === "image") {
      const registerRes = await axios.post(
        "https://api.linkedin.com/v2/assets?action=registerUpload",
        {
          registerUploadRequest: {
            recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
            owner: author,
            serviceRelationships: [
              {
                relationshipType: "OWNER",
                identifier: "urn:li:userGeneratedContent",
              },
            ],
          },
        },
        { headers: linkedinHeaders }
      );

      const uploadUrl = registerRes.data.value.uploadMechanism[
        "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
      ].uploadUrl;
      const asset = registerRes.data.value.asset;

      const imageBuffer = fs.readFileSync(mediaFile.path);
      await axios.put(uploadUrl, imageBuffer, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": mediaFile.mimetype,
        },
      });

      const postRes = await axios.post(
        "https://api.linkedin.com/v2/ugcPosts",
        {
          author,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text },
              shareMediaCategory: "IMAGE",
              media: [
                {
                  status: "READY",
                  description: { text: "Image" },
                  media: asset,
                  title: { text: "Post Image" },
                },
              ],
            },
          },
          visibility: {
            "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
          },
        },
        { headers: linkedinHeaders }
      );

      fs.unlinkSync(mediaFile.path);
      console.log("✅ Image post successful");
      return res.json({ success: true, data: postRes.data });
    }

    // CASE 3: Video
    if (mediaType === "video") {
      const registerRes = await axios.post(
        "https://api.linkedin.com/v2/assets?action=registerUpload",
        {
          registerUploadRequest: {
            recipes: ["urn:li:digitalmediaRecipe:feedshare-video"],
            owner: author,
            serviceRelationships: [
              {
                relationshipType: "OWNER",
                identifier: "urn:li:userGeneratedContent",
              },
            ],
          },
        },
        { headers: linkedinHeaders }
      );

      const uploadUrl = registerRes.data.value.uploadMechanism[
        "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
      ].uploadUrl;
      const asset = registerRes.data.value.asset;

      const videoBuffer = fs.readFileSync(mediaFile.path);
      await axios.put(uploadUrl, videoBuffer, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      });

      const postRes = await axios.post(
        "https://api.linkedin.com/v2/ugcPosts",
        {
          author,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text },
              shareMediaCategory: "VIDEO",
              media: [
                {
                  status: "READY",
                  description: { text: "Video" },
                  media: asset,
                  title: { text: "Post Video" },
                },
              ],
            },
          },
          visibility: {
            "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
          },
        },
        { headers: linkedinHeaders }
      );

      fs.unlinkSync(mediaFile.path);
      console.log("✅ Video post successful");
      return res.json({ success: true, data: postRes.data });
    }

  } catch (error) {
    console.error("❌ Post Error:", error.response?.data || error.message);
    if (mediaFile?.path && fs.existsSync(mediaFile.path)) {
      fs.unlinkSync(mediaFile.path);
    }
    return res.status(500).json({
      success: false,
      message: error.response?.data?.message || "Post failed",
      error: error.response?.data || error.message,
    });
  }
});

server.listen(9027, '0.0.0.0', () => {
  console.log("✅ Server running on port 9027");
});
// Whatsapp webhook must be publicly accessible, so we use server.listen instead of app.listen
// app.listen(3000, () => {
//   console.log("🚀 Server running on port 3000");
// });