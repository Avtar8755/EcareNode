const express = require('express');
const router = express.Router();
const adminController = require('../controller/admin_controller')
const { verifyToken, checkPermission } = require('../middleware/verify_auth_permission')
const upload = require('../middleware/doctor_file_upload');
const fileUpload = require('../middleware/fileUploadMiddleware')
const { verify } = require('jsonwebtoken');

router.route('/createPermission').post(verifyToken, checkPermission('full_access'), adminController.createPermission)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only,not ${req.method}`
    })
  });
router.route('/createRole').post(verifyToken, checkPermission('full_access'), adminController.createRole)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/assignPermissionsToRole').post(verifyToken, checkPermission('full_access'), adminController.assignPermissionsToRole)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/addHospital').post(verifyToken, checkPermission('full_access'), fileUpload.single('logo'), adminController.addHospital)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/getAllHospitals').get(verifyToken, checkPermission('full_access'), adminController.getAllHospitals)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use GET only, not ${req.method}`
    })
  })
router.route('/inactiveHospitals').post(verifyToken, checkPermission('full_access'), adminController.inactiveHospitals)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use GET only, not ${req.method}`
    })
  })
router.route('/addDepartment').post(verifyToken, checkPermission('full_access'), adminController.addDepartment)
  .all((req, res) => {
    res.status(400).json({
      status: '0',
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  });
router.route('/getAllDepartment')
  .post(verifyToken, checkPermission('full_access'), adminController.getAllDepartment)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    });
  });
router.route('/deleteDepartments')
  .post(verifyToken, checkPermission('full_access'), adminController.inactiveDepartments)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    });
  });

router.route('/addMedicineCategory').post(verifyToken, checkPermission('full_access'), adminController.addMedicineCategory)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/getMedicineCategory').get(verifyToken, checkPermission('full_access'), adminController.getMedicineCategory)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use GET only, not ${req.method}`
    })
  });
router.route('/addMedicine').post(verifyToken, checkPermission('full_access'), adminController.addMedicine)
  .all((req, res) => {
    res.status(400).json({
      status: '0',
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/getMedicineBasedOnCategory').post(verifyToken, checkPermission('full_access'), adminController.getMedicineBasedOnCategory)
  .all((req, res) => {
    res.status(500).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })

  });
router.route('/addDoctorSlot').post(verifyToken, checkPermission('full_access'), adminController.addDoctorSlot)
  .all((req, res) => {
    res.status(500).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/editDoctorSlot').post(verifyToken, checkPermission('full_access'), adminController.editDoctorSlot)
  .all((req, res) => {
    res.status(500).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/getDoctorSlots').post(verifyToken, checkPermission('full_access', 'view_patients'), adminController.getDoctorSlots)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/toggleScheduleStatus').post(verifyToken, checkPermission('full_access', 'view_patients'), adminController.toggleScheduleStatus)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/addGVRReports').post(verifyToken, checkPermission('full_access'), adminController.addGVRReports)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  });
router.route('/getGVRReports').get(verifyToken, checkPermission('full_access', 'add_patient', 'book_appointment'), adminController.getGVRReports)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use GET only, not ${req.method}`
    })
  });
router.route('/getAllDoctorPatients').post(verifyToken, checkPermission('view_patients', 'full_access', 'book_appointment'), adminController.getAllDoctorPatients)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  })
router.route('/getAllHospitalDoctor').post(verifyToken, checkPermission('view_patients', 'full_access'), adminController.getAllHospitalDoctor)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  })
router.route('/toggleUserActiveStatus').post(verifyToken, checkPermission('full_access'), adminController.toggleUserActiveStatus)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  })
router.route('/getAllHospitalDoctor').post(verifyToken, checkPermission('view_patients', 'full_access'), adminController.getAllHospitalDoctor)
  .all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method.Use POST only, not ${req.method}`
    })
  })
router
  .route('/getAllDoctorList')
  .get(
    verifyToken,
    checkPermission('view_patients', 'full_access'),
    adminController.getAllDoctorList
  )
  .all((req, res) => {
    res.status(400).json({
      status: '0',
      message: `Invalid request method. Use GET only, not ${req.method}.`,
    });
  });
router.route('/getDoctorBasedOnPatient')
  .post(verifyToken,
    checkPermission('view_patients', 'full_access'),
    adminController.getDoctorBasedOnPatient
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/addQualification')
  .post(verifyToken,
    checkPermission('full_access'),
    adminController.addQualification
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/getAllQualification')
  .get(verifyToken,
    checkPermission('full_access'),
    adminController.getAllQualification
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/getActiveQualification')
  .get(verifyToken,
    checkPermission('full_access'),
    adminController.getAllQualification
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/addSpecialization')
  .post(verifyToken,
    checkPermission('full_access'),
    adminController.addSpecialization
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/toggleSpecializationActiveStatus')
  .post(verifyToken,
    checkPermission('full_access'),
    adminController.toggleSpecializationActiveStatus
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })


router.route('/getAllSpecializations')
  .post(verifyToken,
    checkPermission('full_access'),
    adminController.getAllSpecializations
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use GET only, not ${req.method}`
    })
  })
router.route('/getAllActiveSpecializations')
  .get(verifyToken,
    checkPermission('full_access'),
    adminController.getAllActiveSpecializations
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/getAllNures')
  .post(verifyToken,
    checkPermission('full_access'),
    adminController.getAllNures
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })
router.route('/getPatientsByHospital')
  .post(verifyToken,
    checkPermission('full_access'),
    adminController.getPatientsByHospital
  ).all((req, res) => {
    res.status(400).json({
      status: "0",
      message: `Invalid request method. Use POST only, not ${req.method}`
    })
  })



module.exports = router;