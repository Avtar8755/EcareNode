const multer = require("multer");
const path = require("path");
const fs = require("fs");

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = path.join(__dirname, "../uploads/labReports");
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    // always use originalname extension
    let ext = path.extname(file.originalname);
    if (!ext) ext = ".jpg"; // default fallback

    const newName = `${Date.now()}${ext}`;
    console.log(`📂 Uploaded file: ${file.originalname} ${file.mimetype}`);
    console.log("📂 Saving file as:", newName);

    cb(null, newName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

module.exports = upload;
