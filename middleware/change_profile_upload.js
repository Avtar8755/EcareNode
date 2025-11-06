const multer = require('multer');
const path = require('path');
const fs = require('fs');

const getUploadPath = (role) => {
  if (role === 'doctor' || role === 'nurse') return 'uploads/doctor_certificate';
  if (role === 'patient') return 'uploads/patient_files';
  return 'uploads/others';
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const role = req.body.role || 'others';
    const dir = getUploadPath(role);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

module.exports = upload;
