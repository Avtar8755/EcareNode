const express = require('express');
const router = express.Router();
const user_route=require('../router/user_route')
const admin_route=require('../router/admin_route')
const doctor_route=require('../router/doctor_route')
const nurse_route=require('../router/nurse_route')
const bankRoute=require('../router/bank_route')
const patient_nurse=require('../router/patient_nurse_route')
const chat_route=require('../router/chat_route')

router.use('/auth/api',chat_route);
router.use('/auth/api',user_route);
router.use('/auth/api',admin_route);
router.use('/auth/api',doctor_route);
router.use('/auth/api',nurse_route);
router.use('/auth/api',bankRoute);
router.use('/auth/api',patient_nurse);




module.exports=router;