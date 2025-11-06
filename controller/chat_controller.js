const ChatRoom =require("../models/chat_process/ChatRoom");
const User =require("../models/users/users_model");
const baseUrl =require("../middleware/helpers/baseUrl");
require("dotenv").config();
const ChatMessage=require("../models/chat_process/chat_message");

//Its create at a time of the first appoinment completion between doctor and patient
exports.createChatRoom=async(req,res)=>{
    try {
    const { patient_id, doctor_id, nurse_id } = req.body;

    const existingRoom = await ChatRoom.findOne({ patient_id, doctor_id });
    if (existingRoom) {
      return res.status(200).json({ success: true, room: existingRoom });
    }

    const patient = await User.findById(patient_id);
    const doctor = await User.findById(doctor_id);
    const nurse = nurse_id ? await User.findById(nurse_id) : null;

    if (!patient || !doctor) {
      return res.status(400).json({ success: false, message: "Doctor or patient not found" });
    }

    const room_id = `room_${patient_id}_${doctor_id}`;
    const members = nurse_id ? [patient_id, doctor_id, nurse_id] : [patient_id, doctor_id];

    const newRoom = new ChatRoom({
      room_id,
      doctor_id,
      doctor_name: doctor.name,
      patient_id,
      patient_name: patient.name,
      nurse_id: nurse ? nurse._id : null,
      nurse_name: nurse ? nurse.name : null,
      members,
    });

    await newRoom.save();

    res.status(201).json({ success: true, room: newRoom });
  } catch (error) {
    console.error("Error creating room:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
}

// exports.getChatsRooms = async (req, res) => {
//   try {
//     const userId = String(req.userId);
//     const role = req.role;
//     const baseUrl = process.env.BASE_URL || ""; // ✅ from .env file

//     console.log("Fetching rooms for user:", userId, "with role:", role);

//     // 🔹 Find all rooms where user is a member
//     const rooms = await ChatRoom.find({
//       members: { $in: [userId] },
//     });

//     if (!rooms.length) {
//       return res.status(200).json({ success: true, rooms: [] });
//     }

//     // 🔹 Collect all related user IDs (doctor/patient/nurse)
//     const userIds = [
//       ...new Set(
//         rooms.flatMap((r) =>
//           [r.doctor_id, r.patient_id, r.nurse_id]
//             .filter(Boolean)
//             .map((id) => String(id))
//         )
//       ),
//     ];

//     // 🔹 Fetch users
//     const users = await User.find({ _id: { $in: userIds } }).select(
//       "_id name role certificate"
//     );

//     // 🔹 Create map of userId → user info
//     const userMap = users.reduce((map, u) => {
//       map[String(u._id)] = u;
//       return map;
//     }, {});

//     // 🔹 Format rooms
//     const formattedRooms = rooms.map((room) => {
//       let displayUser = null;

//       if (role === "patient") {
//         displayUser = userMap[String(room.doctor_id)];
//       } else if (role === "doctor" || role === "nurse") {
//         displayUser = userMap[String(room.patient_id)];
//       }

//       // 🔹 Safely build image URL
//       const displayImage =
//         displayUser && displayUser.certificate
//           ? `${baseUrl}${String(displayUser.certificate)}`
//           : null;

//       return {
//         room_id: room.room_id,
//         displayId: displayUser?._id?.toString() || "",
//         displayName: displayUser?.name || "",
//         displayImage,
//         last_message: room.last_message || "",
//         last_updated: room.updatedAt || room.createdAt,
//       };
//     });

//     return res.status(200).json({ success: true, rooms: formattedRooms });
//   } catch (error) {
//     console.error("Error fetching rooms:", error);
//     res
//       .status(500)
//       .json({ success: false, message: error.message || "Server error" });
//   }
// };

exports.getChatsRooms = async (req, res) => {
  try {
    const userId = String(req.userId);
    const role = req.role;
    const baseUrl = process.env.BASE_URL || "";

    console.log("Fetching rooms for user:", userId, "with role:", role);

    // 🔹 Find all rooms where user is a member
    const rooms = await ChatRoom.find({
      members: { $in: [userId] },
    });

    if (!rooms.length) {
      return res.status(200).json({ success: true, rooms: [] });
    }

    // 🔹 Collect all related user IDs
    const userIds = [
      ...new Set(
        rooms.flatMap((r) =>
          [r.doctor_id, r.patient_id, r.nurse_id]
            .filter(Boolean)
            .map((id) => String(id))
        )
      ),
    ];

    // 🔹 Fetch users
    const users = await User.find({ _id: { $in: userIds } }).select(
      "_id name role certificate"
    );

    // 🔹 Map of userId → user
    const userMap = users.reduce((map, u) => {
      map[String(u._id)] = u;
      return map;
    }, {});

    // 🔹 Collect all room IDs to fetch last message
    const roomIds = rooms.map((r) => r.room_id);

    // 🔹 Fetch last message per room
    const lastMessages = await ChatMessage.aggregate([
      { $match: { room_id: { $in: roomIds } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$room_id",
          lastMessage: { $first: "$$ROOT" },
        },
      },
    ]);

    // 🔹 Convert to map for fast access
    const lastMessageMap = {};
    for (const lm of lastMessages) {
      lastMessageMap[lm._id] = lm.lastMessage;
    }

    // 🔹 Format rooms
    const formattedRooms = rooms.map((room) => {
      let displayUser = null;
      if (role === "patient") {
        displayUser = userMap[String(room.doctor_id)];
      } else if (role === "doctor" || role === "nurse") {
        displayUser = userMap[String(room.patient_id)];
      }

      const displayImage =
        displayUser && displayUser.certificate
          ? `${baseUrl}${String(displayUser.certificate)}`
          : null;

      // 🟢 Last message details
      const lastMsg = lastMessageMap[room.room_id];
      const messageText =
        lastMsg?.message_type === "image"
          ? "📷 Photo"
          : lastMsg?.message || "";

      const lastMessageTime = lastMsg?.createdAt || room.createdAt;

      // 🧠 Optional: Sender details
      let senderName = "";
      if (lastMsg?.sender_id) {
        const senderInfo = userMap[String(lastMsg.sender_id)];
        if (senderInfo) {
          senderName =
            String(lastMsg.sender_id) === userId
              ? "You"
              : senderInfo.name || "";
        }
      }

      return {
        room_id: room.room_id,
        displayId: displayUser?._id?.toString() || "",
        displayName: displayUser?.name || "",
        displayImage,
        last_message: {
          text: messageText,
          type: lastMsg?.message_type || "text",
          sender_id: lastMsg?.sender_id || null,
          sender_name: senderName,
          createdAt: lastMessageTime,
        },
      };
    });

    // 🔹 Sort rooms by message time
    formattedRooms.sort(
      (a, b) =>
        new Date(b.last_message.createdAt) -
        new Date(a.last_message.createdAt)
    );

    return res.status(200).json({ success: true, rooms: formattedRooms });
  } catch (error) {
    console.error("❌ Error fetching rooms:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Server error",
    });
  }
};


exports.getMessagesByRoom = async (req, res) => {
  try {
    const { roomId } = req.query;
    console.log("Fetching messages for room:", roomId);
    const messages = await ChatMessage.find({ room_id: roomId }).sort({ createdAt: 1 }).populate("sender_id", "name role certificate");
    res.status(200).json({ success: true, messages });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};





