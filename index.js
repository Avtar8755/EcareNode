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

const ChatMessage = require('./models/chat_process/chat_message');
const ChatRoom = require('./models/chat_process/ChatRoom');
const logger = require("./utlis/logger");

const app = express();
app.set("trust proxy", 1);

// ✅ Serve static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ✅ Strong CORS config (do this FIRST)
const allowedOrigins = [
  "https://ecare.ennaya.co",
  "http://localhost:9088"
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.header("Access-Control-Allow-Credentials", "true");

  // ✅ Handle preflight requests
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }

  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ✅ Setup routes *after* CORS
app.use(allRoutes);

// ✅ Setup HTTP + Socket.io
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// ✅ Connect DB
connectDataBase().then(seedRolesAndPermissions);

const PORT = process.env.PORT || 9027;

// ✅ SOCKET.IO EVENTS
io.on("connection", (socket) => {
  logger.info(`🟢 User connected: ${socket.id}`);

  socket.on("joinRoom", (room_id) => {
    socket.join(room_id);
    logger.info(`✅ ${socket.id} joined room ${room_id}`);
  });

  socket.on("sendMessage", async (data) => {
    try {
      const {
        room_id,
        sender_id,
        receiver_id = null,
        message,
        message_type = "text",
        file_url,
      } = data;

      const newMessage = await ChatMessage.create({
        room_id,
        sender_id,
        message,
        message_type,
        file_url,
      });

      const populatedMessage = await ChatMessage.findById(newMessage._id)
        .populate("sender_id", "name role certificate");

      await ChatRoom.updateOne(
        { room_id },
        { last_message: message, updatedAt: new Date() }
      );

      io.to(room_id).emit("receiveMessage", populatedMessage);
      io.emit("new_message", populatedMessage);

      logger.info(`💬 Message sent in room ${room_id}: ${message}`);
    } catch (err) {
      console.error("❌ Error in sendMessage:", err);
    }
  });

  socket.on("disconnect", () => {
    logger.info(`🔴 User disconnected: ${socket.id}`);
  });
});

// ✅ Start server
server.listen(PORT, () => {
  logger.info(`🚀 Server running securely on port ${PORT}`);
});
