const express=require('express');
const router=express.Router();
const user_controller = require('../controller/user_contoller')
const {verifyToken,checkPermission}=require('../middleware/verify_auth_permission')
const upload=require('../middleware/doctor_file_upload')
const nurseupload=require('../middleware/nurse_file_upload_middleware')
const profileUpdate = require('../middleware/change_profile_upload')


router.route('/login').post(user_controller.login).all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method,Use POST only, not ${req.method}`
    })
});
router.route('/deleteAccount').post(user_controller.deleteAccount).all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method,Use POST only, not ${req.method}`
    })
});
router.route('/registration').post(verifyToken,checkPermission('full_access'),upload.single('certificate'),user_controller.registration)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method.Use POST only, not ${req.method}`
    })
});
router.route("/add-patient").post(verifyToken,checkPermission('full_access','add_patient'),upload.single('certificate'),user_controller.registration)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method.Use POST only,not ${req.method}`
    })
});
router.route('/showSlotBasedonDoctor')
.post(verifyToken,checkPermission('book_appointment',''),user_controller.showSlotBasedonDoctor)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
          message:`Invalid request method.Use POST only, not ${req.method}`
    })
})

router.route('/getAllPatientAppointment')
.get(verifyToken,checkPermission('book_appointment','full_access'),user_controller.getAllPatientAppointment)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use GET only, not ${req.method}`
    })
})
router.route('/checkbookAppointmentForPatient')
.post(verifyToken,checkPermission('book_appointment'),user_controller.checkbookAppointmentForPatient)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/getPatientDoctorAndHospitalDoctors')
.get(verifyToken,checkPermission('book_appointment','view_patients'),user_controller.getPatientDoctorAndHospitalDoctors)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use GET only, not ${req.method}`
    })
})
router.route('/getConsultedDoctorsWithLastAppointment')
.post(verifyToken,checkPermission('book_appointment','view_patients'),user_controller.getConsultedDoctorsWithLastAppointment)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/fetchPatientDetails')
.post(verifyToken,checkPermission('book_appointment','view_patients','view_reports'),user_controller.fetchPatientDetails)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/editDoctorProfile')
.post(verifyToken,checkPermission('full_access'),user_controller.editDoctorProfile)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/updateAllUser')
.post(verifyToken,checkPermission('full_access','view_patients'),user_controller.updateAllUser)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/listOfAllPatientBasedOnNumber')
.post(verifyToken,checkPermission('full_access','view_patients','book_appointment'),user_controller.listOfAllPatientBasedOnNumber)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
//verifyToken,checkPermission('full_access','view_patients','book_appointment'),
router.route('/generatePatientToken')
.post(user_controller.generatePatientToken)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/changePassword')
.post(verifyToken,checkPermission('full_access','view_patients','book_appointment'),user_controller.changePassword)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})

router.route('/forgotPassword')
.post(user_controller.forgotPassword)
.all((req,res)=>{
    res.status(400).json({
         status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/verifyOtp')
.post(user_controller.verifyOtp)
.all((req,res)=>{
    res.status(400).json({
         status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/resetPassword')
.post(user_controller.resetPassword)
.all((req,res)=>{
    res.status(400).json({
         status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})



router.route('/updateProfile')
.post(verifyToken,checkPermission('full_access','view_patients','book_appointment'),profileUpdate.single('profile_image'),user_controller.updateProfile)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/sendNotification')
.post(user_controller.sendNotification)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/logout')
.post(verifyToken,user_controller.logout)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})




module.exports = router;