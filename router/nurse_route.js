const express = require('express')
const router = express.Router()
const { verifyToken, checkPermission } = require('../middleware/verify_auth_permission')
const nurse_controller = require('../controller/nurse_controller')
const uploadPrescription = require('../middleware/prescription_images')

router.route('/addHealthReports')
    .post(verifyToken, checkPermission('view_patients','view_prescription'), nurse_controller.addHealthReports)
    .all((req, res) => {
        res.status(400).json({
            status: "0",
            message: `Invalid request method.Use POST only, not ${req.method}`
        })
    })
router.route('/getHealthReports')
    .post(verifyToken, checkPermission('view_patients','book_appointment','full_access'), nurse_controller.getHealthReports)
    .all((req, res) => {
        res.status(400).json({
            status: "0",
            message: `Invalid request method.Use POST only, not ${req.method}`
        })
    })

    router.route('/getPatientList')
    .get(verifyToken,checkPermission('view_patients','full_access'),nurse_controller.getPatientList)
    .all((req,res)=>{
        res.status(400).json({
            status:'0',
            message:`Invalid request method. Use GET only, not ${req.method}`
        })
    })

    router.route('/bookAppoinmentForPatient')
    .post(verifyToken,checkPermission('book_appointment','view_patients','full_access'),nurse_controller.bookAppoinmentForPatient)
    .all((req,res)=>{
        res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })

    router.route('/getAllDoctorAppoinment')
    .post(verifyToken,checkPermission('view_patients'),nurse_controller.getAllDoctorAppoinment)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    });

    router.route('/updateAppointmentStatus')
    .post(verifyToken,checkPermission('view_patients'),nurse_controller.updateAppointmentStatus)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })

    router.route('/uploadAppointmentPrescriptionForPatient')
    .post(verifyToken,checkPermission('view_patients','view_prescription'),uploadPrescription.single('prescriptionImage'),nurse_controller.uploadAppointmentPrescriptionForPatient)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/getAllPrescriptionForPatient')
    .post(verifyToken,checkPermission('view_patients','view_prescription','full_access'),nurse_controller.getAllPrescriptionForPatient)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/addDoctorLeave')
    .post(verifyToken,checkPermission('view_patients'),nurse_controller.addDoctorLeave)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/getDoctorLeaves')
    .post(verifyToken,checkPermission('view_patients'),nurse_controller.getDoctorLeaves)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/createAppoinmentBasedOnNextSchDate')
    .post(verifyToken,checkPermission('view_patients','view_prescription'),nurse_controller.createAppoinmentBasedOnNextSchDate)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/appoinmentsAcceptCancelled')
    .post(verifyToken,checkPermission('view_patients','view_prescription'),nurse_controller.appoinmentsAcceptCancelled)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/getLastVitalsDetails')
    .post(verifyToken,checkPermission('view_patients','view_prescription','full_access'),nurse_controller.getLastVitalsDetails)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/searchPatientsByPhone')
    .post(verifyToken,checkPermission('add_patient','full_access'),nurse_controller.searchPatientsByPhone)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use POST only, not ${req.method}`
        })
    })
    router.route('/getDashboardStats')
    .get(verifyToken,checkPermission('full_access','view_patients','view_prescription'),nurse_controller.getDashboardStats)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use GET only, not ${req.method}`
        })
    })
    router.route('/getAppointmentsByStatus')
    .get(verifyToken,checkPermission('full_access','view_patients','view_prescription'),nurse_controller.getAppointmentsByStatus)
    .all((req,res)=>{
        return res.status(400).json({
            status:"0",
            message:`Invalid request method. Use GET only, not ${req.method}`
        })
    })



module.exports = router