const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    let folder = '';
    if (req.body.role === 'patient') {
      folder = path.join(__dirname, '../uploads/patient_files');
    } else {
      folder = path.join(__dirname, '../uploads/doctor_certificate');
    }

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }

    cb(null, folder);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const fileName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, fileName);
  },
});

const upload = multer({ storage });

module.exports = upload;

// const multer = require('multer');
// const path = require('path');
// const fs = require('fs');

// // Define upload folder path
// const uploadFolder = path.join(__dirname, '../uploads/doctor_certificate');

// // Create the folder if it doesn't exist
// if (!fs.existsSync(uploadFolder)) {
//   fs.mkdirSync(uploadFolder, { recursive: true });
// }

// // Configure Multer storage
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//       let folder = '';
//     if (req.body.role === 'patient') {
//       folder = path.join(__dirname, '../uploads/patient_files');
//     } else {
//       folder = path.join(__dirname, '../uploads/doctor_certificate');
//     }
//   //   cb(null, uploadFolder);
//   // },
//   // filename: function (req, file, cb) {
//   //   const ext = path.extname(file.originalname);
//   //   const fileName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
//   //   cb(null, fileName);
//   // },
//   if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, { recursive: true });
//     }

//     cb(null, folder);
//   },
//   filename: function (req, file, cb) {
//     const ext = path.extname(file.originalname);
//     const fileName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
//     cb(null, fileName);
//   },
  
// });

// const upload = multer({ storage });

// module.exports = upload;
