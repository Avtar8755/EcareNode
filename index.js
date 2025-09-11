const express = require('express')
const mongoose= require('mongoose')
const cors =require('cors');
const allRoutes = require('./router/main_route')
const connectDataBase = require('./config/dbconfig')
const seedRolesAndPermissions = require('./seed/seedRolesPermissions');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const path = require('path');
require('dotenv').config();

const multer = require("multer");
const faceapi = require("@vladmandic/face-api");
const tf = require("@tensorflow/tfjs-node");
const fs = require("fs");
const User = require("./models/face_detection/user");



const app = express();
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const http=require('http')
const server = http.createServer(app);

connectDataBase().then(seedRolesAndPermissions);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(allRoutes);




const PORT = process.env.PORT || 9027;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
// const express = require('express');
// const mongoose = require('mongoose');
// const cors = require('cors');
// const allRoutes = require('./router/main_route');
// const connectDataBase = require('./config/dbconfig');
// const seedRolesAndPermissions = require('./seed/seedRolesPermissions');
// const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
// const path = require('path');
// require('dotenv').config();
// require("./utlis/queues/mailQueue");


// const multer = require("multer");
// const faceapi = require("@vladmandic/face-api");
// const tf = require("@tensorflow/tfjs-node");
// const fs = require("fs");
// const User = require("./models/face_detection/user");

// const app = express();
// app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// const http = require('http');
// const server = http.createServer(app);

// connectDataBase().then(seedRolesAndPermissions);
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
// app.use(cors());
// app.use(allRoutes);

// // ================== FACE AUTH CODE START ==================

// // Multer setup (save uploaded images in /uploads only for registration)
// const storage = multer.diskStorage({
//   destination: (req, file, cb) => cb(null, "uploads/"),
//   filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
// });
// const upload = multer({ storage });

// // Load FaceAPI models once
// async function loadModels() {
//   await faceapi.nets.ssdMobilenetv1.loadFromDisk("./models");
//   await faceapi.nets.faceLandmark68Net.loadFromDisk("./models");
//   await faceapi.nets.faceRecognitionNet.loadFromDisk("./models");
//   console.log("✅ FaceAPI Models Loaded");
// }
// loadModels();

// // Helper: get face descriptor (128D vector)
// async function getDescriptor(filePath) {
//   const buffer = fs.readFileSync(filePath);
//   const img = tf.node.decodeImage(buffer, 3);
//   const det = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
//   img.dispose();
//   return det ? Array.from(det.descriptor) : null;
// }

// // 📌 Register User (with image storage)
// app.post("/face/register/:userId", upload.single("image"), async (req, res) => {
//   try {
//     const descriptor = await getDescriptor(req.file.path);
//     if (!descriptor) return res.status(400).json({ error: "No face detected" });

//     const user = new User({
//       userId: req.params.userId,
//       name: req.body.name || "",
//       imagePath: req.file.path, // sirf ek hi image rakhenge
//       descriptors: [descriptor], // ek se jyada bhi save kar sakte ho future me
//       logs: []
//     });

//     await user.save();
//     res.json({ message: "User Registered ✅", userId: user.userId });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // 📌 Verify & Check-In/Check-Out (⚡ no image storage, only logs)
// app.post("/face/verify/:userId/:type", upload.single("image"), async (req, res) => {
//   try {
//     const { userId, type } = req.params;
//     if (!["checkin", "checkout"].includes(type)) {
//       return res.status(400).json({ error: "Invalid type" });
//     }

//     const user = await User.findOne({ userId });
//     if (!user) {
//       fs.unlinkSync(req.file.path);
//       return res.status(404).json({ error: "User not found" });}

//     const descriptor = await getDescriptor(req.file.path);
//     if (!descriptor){ 
//       fs.unlinkSync(req.file.path);
//       return res.status(400).json({ error: "No face detected" });}

//     // Match against multiple saved descriptors
//     let minDistance = Infinity;
//     for (const saved of user.descriptors) {
//       const distance = faceapi.euclideanDistance(saved, descriptor);
//       if (distance < minDistance) minDistance = distance;
//     }

//     const threshold = 0.45; // adjust if needed
//     const verified = minDistance < threshold;

//     if (verified) {
//       // ✅ Sirf log entry save karo (image store mat karo)
//       user.logs.push({ type, timestamp: new Date() });
//       await user.save();
//     }

//     // Temporary uploaded file delete kar do (verify ke liye aayi thi)
//     fs.unlinkSync(req.file.path);

//     res.json({
//       userId,
//       verified,
//       type,
//       distance: minDistance,
//       logs: user.logs,
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // ================== FACE AUTH CODE END ==================

// const PORT = process.env.PORT || 9027;
// server.listen(PORT, () => {
//   console.log(`🚀 Server running on port ${PORT}`);
// });



