const express = require("express");
const router = express.Router();
const multer = require("multer");

const { uploadAudio } = require("../controller/audio_controller");

const upload = multer({ dest: "uploads/audio/" });

router.post("/transcribe", upload.single("audio"), uploadAudio);

module.exports = router;