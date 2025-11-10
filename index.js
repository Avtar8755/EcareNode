const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const allRoutes = require("./router/main_route");
const connectDataBase = require("./config/dbconfig");
const seedRolesAndPermissions = require("./seed/seedRolesPermissions");
const path = require("path");
require("dotenv").config();

const http = require("http");
const { Server } = require("socket.io");

const ChatMessage = require("./models/chat_process/chat_message");
const ChatRoom = require("./models/chat_process/ChatRoom");

const logger = require("./utils/logger"); // ✅ import logger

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
  logger.info(`🟢 User connected: ${socket.id}`);

  socket.on("joinRoom", (room_id) => {
    socket.join(room_id);
    logger.info(`✅ ${socket.id} joined room ${room_id}`);
  });

  socket.on("sendMessage", async (data) => {
    try {
      const { room_id, sender_id, receiver_id = null, message, message_type = "text", file_url } = data;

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
      logger.error(`❌ Error in sendMessage: ${err.message}`);
    }
  });

  socket.on("disconnect", () => {
    logger.info(`🔴 User disconnected: ${socket.id}`);
  });
});

server.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT}`);
});
