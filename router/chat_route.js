const express = require("express");
const router = express.Router();
const chatController = require("../controller/chat_controller");
const { verifyToken,checkPermission } = require("../middleware/verify_auth_permission");

router
  .route("/getChatsRooms")
  .get(verifyToken, checkPermission("access_chat"), chatController.getChatsRooms)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use GET only, not ${req.method}`,
    });
  });
router
  .route("/getMessagesByRoom")
  .get(verifyToken, checkPermission("access_chat"), chatController.getMessagesByRoom)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use GET only, not ${req.method}`,
    });
  });


module.exports = router;