const express = require('express');
const router = express.Router();
const { verifyToken, checkPermission } = require('../middleware/verify_auth_permission')
const doctor_controller = require('../controller/doctor_controller')

router.route('/createPrescriptionParent').post(
    verifyToken,
    checkPermission('write_prescription'),
    doctor_controller.createPrescriptionParent
).all((req, res) => {
    res.status(400).json({
        status: "0",
        message: `Invalid request method. Use POST only, not ${req.method}`
    })
});

router.route('/addMedicineToPrescription').post(
    verifyToken,
    checkPermission('write_prescription'),
    doctor_controller.addMedicineToPrescription
).all((req,res) => {
    res.status(400).json({
        status: "0",
        message: `Invalid request method. Use POST only, not ${req.method}`
    })
});

router.route('/getPrescriptionHeaderBasedOnPatient')
.post(verifyToken,checkPermission('view_prescription','full_access'),doctor_controller.getPrescriptionHeaderBasedOnPatient)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})

router.route('/getLinesBasedOnPrescription')
.post(verifyToken,checkPermission('view_prescription'),doctor_controller.getLinesBasedOnPrescription)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method.Use POST only, not ${req.method}`
    })
})

router.route('/getDoctorsByDate')
.post(verifyToken,checkPermission('add_patient','book_appointment','full_access'),doctor_controller.getDoctorsByDate)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/getAppoinmentBasedOnPatient')
.post(verifyToken,checkPermission('view_patients','view_prescription','full_access'),doctor_controller.getAppoinmentBasedOnPatient)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/getDoctorPaymentDetails')
.get(verifyToken,checkPermission('write_prescription'),doctor_controller.getDoctorPayments)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use GET only, not ${req.method}`
    })
})
router.route('/getPaymentHistory')
.post(verifyToken,checkPermission('full_access','view_patients','view_prescription'),doctor_controller.getPaymentHistory)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/addPaymentFromAppointment')
.post(verifyToken,checkPermission('view_patients','view_prescription','full_access'),doctor_controller.addPaymentFromAppointment)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})
router.route('/getPaymentsForDoctorWise')
.get(verifyToken,checkPermission('view_patients','view_prescription','full_access'),doctor_controller.getPaymentsForDoctorWise)
.all((req,res)=>{
    res.status(400).json({
        status:"0",
        message:`Invalid request method. Use POST only, not ${req.method}`
    })
})


module.exports = router;