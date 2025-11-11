const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const allRoutes = require('./router/main_route');
const connectDataBase = require('./config/dbconfig');
const seedRolesAndPermissions = require('./seed/seedRolesPermissions');
const path = require('path');
require('dotenv').config();

const http = require('http');
const { Server } = require('socket.io');
const {logger} = require("./utlis/logger");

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
    const { room_id, sender_id,receiver_id = null, message, message_type = "text", file_url } = data;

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

server.listen(9027, '0.0.0.0', () => {
  console.log("✅ Server running on port 9027");
});


// ✅ Start server
// server.listen(PORT, '0', () => {
//   console.log(`🚀 Server running on port ${PORT}`);
// });


// const express = require('express')
// const mongoose= require('mongoose')
// const cors =require('cors');
// const allRoutes = require('./router/main_route')
// const connectDataBase = require('./config/dbconfig')
// const seedRolesAndPermissions = require('./seed/seedRolesPermissions');
// const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
// const path = require('path');
// require('dotenv').config();

// const multer = require("multer");

// const fs = require("fs");
// const User = require("./models/face_detection/user");



// const app = express();
// app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// const http=require('http')
// const server = http.createServer(app);

// connectDataBase().then(seedRolesAndPermissions);
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
// app.use(cors());
// app.use(allRoutes);




// const PORT = process.env.PORT || 9027;
// server.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });