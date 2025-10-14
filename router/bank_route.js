const express = require('express');
const router = express.Router();
const bankController = require('../controller/for_bank_enc_dec_contr')
//openssl pkcs12 -in ~/Desktop/test_bank_private.p12 -out ~/Desktop/private_key.pem -nodes
router.route('/encryptData').
post(bankController.encryptData)
.all((req,res)=>{
    res.status(400).json({
status:"0",
message:`Invalid request method.Use POST only, not ${req.method}`
    })
})
router.route('/decryptData').
post(bankController.decryptData)
.all((req,res)=>{
    res.status(400).json({
status:"0",
message:`Invalid request method.Use POST only, not ${req.method}`
    })
})
router.route('/encryptDataFromMSDPEM').
post(bankController.encryptDataFromMSDPEM)
.all((req,res)=>{
    res.status(400).json({
status:"0",
message:`Invalid request method.Use POST only, not ${req.method}`
    })
})
router.route('/encryptDataPKCS7').
post(bankController.encryptDataPKCS7)
.all((req,res)=>{
    res.status(400).json({
status:"0",
message:`Invalid request method.Use POST only, not ${req.method}`
    })
})


module.exports = router;