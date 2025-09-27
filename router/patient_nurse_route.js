const express = require('express')
const router = express.Router()
const { verifyToken, checkPermission } = require('../middleware/verify_auth_permission')
const patient_nurseCont = require('../controller/nurse_patient_controller')
const uploadLabReport = require("../middleware/lab_reports_upload");

// router.route('/uploadLabReport')
//     .post(verifyToken, checkPermission('view_prescription', 'view_patients'), uploadLabReport.array("reportFiles", 10),patient_nurseCont.uploadLabReport)
//     .all((req, res) => {
//         res.status(400).json({
//             status: "0",
//             message: `Invalid request method.Use POST only, not ${req.method}`
//         })
//     })

router.route("/uploadLabReport")
  .post(
    verifyToken,
    checkPermission("view_prescription", "view_patients"),
    uploadLabReport.array("reportFiles", 10),   // field name MUST be reportFiles
    patient_nurseCont.uploadLabReport
  )
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    });
  });

router.route('/addMedicalHistory')
.post(verifyToken,checkPermission('view_prescription', 'view_patients'),patient_nurseCont.addMedicalHistory)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method.Use POST only, not ${req.method}`
    })
})

router.route('/getMedicalHistoryByPatient')
.post(verifyToken,checkPermission('view_prescription', 'view_patients','full_access'),patient_nurseCont.getMedicalHistoryByPatient)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/getLapReportsBasedOnPatient')
.post(verifyToken,checkPermission('view_prescription', 'view_patients','full_access'),patient_nurseCont.getLapReportsBasedOnPatient)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})

module.exports = router;