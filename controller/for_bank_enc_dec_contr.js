const fs = require('fs');
const forge = require('node-forge');
const { DefaultAzureCredential } = require('@azure/identity');
const { SecretClient } = require('@azure/keyvault-secrets');
require('dotenv').config();

const credential = new DefaultAzureCredential();
const vaultUrl = process.env.KEY_VAULT_URL;
const publicKeySecretName = process.env.AZURE_PUBLIC_KEY_NAME;
const secretClient = new SecretClient(vaultUrl, credential);


exports.encryptDataFromKeyVoletAzure = async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const publicKeySecret = await secretClient.getSecret(publicKeySecretName);
    const fullPem = publicKeySecret.value;

    const certMatch = fullPem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/);

    if (!certMatch) {
      return res.status(500).json({ error: 'Invalid certificate format in Azure Key Vault' });
    }

    const certPem = certMatch[0];
    const cert = forge.pki.certificateFromPem(certPem);
    const publicKey = cert.publicKey;

    const encrypted = publicKey.encrypt(message, 'RSA-OAEP');
    const encryptedBase64 = forge.util.encode64(encrypted);

    return res.json({
      encrypted: encryptedBase64,
      message: "Data encrypted successfully using Azure Key Vault public key"
    });

  } catch (err) {
    console.error('Encryption error:', err);
    return res.status(500).json({ error: 'Encryption failed', details: err.message });
  }
};

exports.decryptDataFromKeyChainAzure = async (req, res) => {
  try {
    const { encrypted } = req.body;

    if (!encrypted) {
      return res.status(400).json({ error: 'Encrypted data not provided' });
    }

    // Load PEM string from Azure Key Vault (same as used for encryption)
    const secretBundle = await secretClient.getSecret(publicKeySecretName);
    const fullPem = secretBundle.value;

    // Extract the private key from the PEM
    const privateKeyMatch = fullPem.match(/-----BEGIN PRIVATE KEY-----[\s\S]+?-----END PRIVATE KEY-----/);

    if (!privateKeyMatch) {
      return res.status(500).json({ error: 'Private key not found in PEM' });
    }

    const privateKeyPem = privateKeyMatch[0];
    const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
    const encryptedBytes = forge.util.decode64(encrypted);
    const decrypted = privateKey.decrypt(encryptedBytes, 'RSA-OAEP');

    return res.json({
      decrypted,
      message: "Data decrypted successfully using private key from Azure Key Vault"
    });

  } catch (error) {
    console.error('Decryption error:', error);
    return res.status(500).json({
      error: 'Failed to decrypt data',
      details: error.message
    });
  }
};

exports.encryptData = async (req, res) => {
  try {
    const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');
    const certificate = forge.pki.certificateFromPem(certPem);
    let messageObj = req.body;
    if (!messageObj || Object.keys(messageObj).length === 0) {
      return res.status(400).json({ error: 'Request body is empty' });
    }
    const messageStr = JSON.stringify(messageObj);
    const p7 = forge.pkcs7.createEnvelopedData();
    p7.addRecipient(certificate);
    p7.content = forge.util.createBuffer(messageStr, 'utf8');
    p7.encrypt();
    const der = forge.asn1.toDer(p7.toAsn1()).getBytes();
    const encryptedBase64 = forge.util.encode64(der);
    return res.json({
      VendorPaymentResp: encryptedBase64,
      message: 'Data encrypted successfully (PKCS#7)'
    });
  } catch (err) {
    console.error('Encryption error:', err);
    return res.status(500).json({ error: 'Encryption failed' });
  }
};

// exports.decryptData = async (req, res) => {
//   try {
//     const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');
//     const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
//     const certificate = forge.pki.certificateFromPem(certPem);
//     const { VendorPaymentResp } = req.body;
//     if (!VendorPaymentResp) return res.status(400).json({ error: 'Encrypted data not provided' });
//     const der = forge.util.decode64(VendorPaymentResp);
//     const asn1 = forge.asn1.fromDer(der);
//     const p7 = forge.pkcs7.messageFromAsn1(asn1);
//     try {
//       p7.decrypt(p7.recipients[0], privateKey, certificate);
//     } catch (decryptErr) {
//       console.error('Decryption failed:', decryptErr);
//       return res.status(400).json({ error: 'Decryption failed. Invalid or corrupted data.' });
//     }
//     if (!p7.content) return res.status(400).json({ error: 'Decrypted content is empty.' });
//     let decryptedContent;
//     try {
//       decryptedContent = JSON.parse(p7.content.toString('utf8'));
//     } catch (parseErr) {
//       console.error('Decrypted content is not valid JSON:', parseErr);
//       return res.status(400).json({ error: 'Decrypted content is not valid JSON.' });
//     }
//     const responsePayload = {
//       VendorPaymentResp: {
//         transID: decryptedContent.VendorPaymentReq.transID,
//         respCode: 200,
//         respDesc: 'Successful',
//         respFromT24: {
//           id: 'PI251260YMV17NKD',
//           status: 'success',
//           orderType: 'CUSTOMER',
//           debitCurrency: decryptedContent.VendorPaymentReq.paymentCurrency,
//           beneficiaryAccountNumber: decryptedContent.VendorPaymentReq.beneficiaryAccountNumber,
//           paymentExecutionDate: new Date().toISOString().slice(0, 8).replace(/-/g, ''), // YYYYMMDD
//           accountWithBankCountryId: 'OM',
//           debitAccountId: 'OMR1612500011001',
//           debitAmount: decryptedContent.VendorPaymentReq.paymentAmount,
//           totalDebitAmount: decryptedContent.VendorPaymentReq.paymentAmount,
//           paymentAmount: decryptedContent.VendorPaymentReq.paymentAmount,
//           accountWithBankBIC: decryptedContent.VendorPaymentReq.accountWithBankBIC,
//           orderingCustomerId: decryptedContent.VendorPaymentReq.orderingCustomerId,
//           beneficiaryName: decryptedContent.VendorPaymentReq.beneficiaryName,
//           paymentCurrency: decryptedContent.VendorPaymentReq.paymentCurrency,
//           paymentOrderProduct: 'OMACHCT'
//         }
//       }
//     };
//     return res.json(responsePayload);

//   } catch (err) {
//     console.error('Unexpected error during decryption:', err);
//     return res.status(500).json({ error: 'Internal server error during decryption.' });
//   }
// };




exports.encryptDataPKCS7 = async (req, res) => {
  try {

    const publicKeyPem = fs.readFileSync('./cert/msdpublickey.pem', 'utf8');
    const publicKey = forge.pki.publicKeyFromPem(publicKeyPem);


    const messageObj = req.body || {};
    if (!Object.keys(messageObj).length) {
      return res.status(400).json({ error: 'Request body is empty' });
    }
    const messageStr = JSON.stringify(messageObj);


    const aesKey = forge.random.getBytesSync(32); // 32 bytes = 256-bit
    const iv = forge.random.getBytesSync(16); // 16 bytes IV

    const cipher = forge.cipher.createCipher('AES-CBC', aesKey);
    cipher.start({ iv: iv });
    cipher.update(forge.util.createBuffer(messageStr, 'utf8'));
    cipher.finish();
    const encryptedMessage = cipher.output.getBytes();
    const encryptedKey = publicKey.encrypt(aesKey, 'RSA-OAEP', {
      md: forge.md.sha256.create(),
      mgf1: { md: forge.md.sha256.create() } // match Java PKCS#7 OAEP
    });

   
    const KEY_IDENTIFIER = 'a_key_id';
    const payload = {
      keyIdentifier: KEY_IDENTIFIER,
      encryptedKey: forge.util.encode64(encryptedKey),
      iv: forge.util.encode64(iv),
      encryptedMessage: forge.util.encode64(encryptedMessage)
    };

    return res.json({
      payload,
      message: 'Data encrypted successfully'
    });

  } catch (err) {
    return res.status(500).json({
      error: 'Encryption failed',
      details: err.message
    });
  }
};



exports.decryptData = async (req, res) => {
  try {
    // Load private key
    const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
    const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

    const { VendorPaymentResp } = req.body;
    if (!VendorPaymentResp) return res.status(400).json({ error: 'Encrypted data not provided' });

    // Decode base64 PKCS#7 envelope
    const der = forge.util.decode64(VendorPaymentResp);
    const asn1 = forge.asn1.fromDer(der);

    // Parse PKCS#7 enveloped data
    const p7 = forge.pkcs7.messageFromAsn1(asn1);

    // Decrypt using private key (AES key is unwrapped internally)
    try {
      const recipient = p7.recipients[0];
      p7.decrypt(recipient, privateKey);
    } catch (decryptErr) {
      console.error('Decryption failed:', decryptErr);
      return res.status(400).json({ error: 'Decryption failed. Invalid or corrupted data.' });
    }

    if (!p7.content) return res.status(400).json({ error: 'Decrypted content is empty.' });

    // Convert decrypted content to string
    const decryptedStr = forge.util.decodeUtf8(p7.content.data || p7.content);

    let decryptedContent;
    try {
      decryptedContent = JSON.parse(decryptedStr);
    } catch (parseErr) {
      console.error('Decrypted content is not valid JSON:', parseErr);
      return res.status(400).json({ error: 'Decrypted content is not valid JSON.' });
    }

    const resp = {
      VendorPaymentResp: {
        transID: decryptedContent.VendorPaymentReq.transID,
        respCode: 200,
        respDesc: 'Successful',
        respFromT24: {
          id: 'PI251260YMV17NKD',
          status: 'success',
          orderType: 'CUSTOMER',
          debitCurrency: decryptedContent.VendorPaymentReq.paymentCurrency,
          beneficiaryAccountNumber: decryptedContent.VendorPaymentReq.beneficiaryAccountNumber,
          paymentExecutionDate: new Date().toISOString().slice(0, 10).replace(/-/g, ''), // YYYYMMDD
          accountWithBankCountryId: 'OM',
          debitAccountId: 'OMR1612500011001',
          debitAmount: decryptedContent.VendorPaymentReq.paymentAmount,
          totalDebitAmount: decryptedContent.VendorPaymentReq.paymentAmount,
          paymentAmount: decryptedContent.VendorPaymentReq.paymentAmount,
          accountWithBankBIC: decryptedContent.VendorPaymentReq.accountWithBankBIC,
          orderingCustomerId: decryptedContent.VendorPaymentReq.orderingCustomerId,
          beneficiaryName: decryptedContent.VendorPaymentReq.beneficiaryName,
          paymentCurrency: decryptedContent.VendorPaymentReq.paymentCurrency,
          paymentOrderProduct: 'OMACHCT'
        }
      }
    };

    return res.json(resp);

  } catch (err) {
    console.error('Unexpected error during decryption:', err);
    return res.status(500).json({ error: 'Internal server error during decryption.' });
  }
};

exports.encryptDataFromMSDPEM = async (req, res) => {
  try {
    const publicKeyPem = fs.readFileSync('./cert/msdpublickey.pem', 'utf8');
    const publicKey = forge.pki.publicKeyFromPem(publicKeyPem);

    const messageObj = req.body || {};
    if (!Object.keys(messageObj).length) {
      return res.status(400).json({ error: 'Request body is empty' });
    }

    const messageStr = JSON.stringify(messageObj);

    // --- Hybrid Encryption ---
    // 1️⃣ Generate AES key and IV
    const aesKey = forge.random.getBytesSync(32); // 256-bit AES
    const iv = forge.random.getBytesSync(16); // 16-byte IV

    // 2️⃣ Encrypt payload with AES-CBC
    const cipher = forge.cipher.createCipher('AES-CBC', aesKey);
    cipher.start({ iv: iv });
    cipher.update(forge.util.createBuffer(messageStr, 'utf8'));
    cipher.finish();
    const encryptedMessage = cipher.output.getBytes();

    // 3️⃣ Encrypt AES key with RSA-OAEP
    const encryptedKey = publicKey.encrypt(aesKey, 'RSA-OAEP', {
      md: forge.md.sha256.create(),
      mgf1: { md: forge.md.sha1.create() } // match Java PKCS#7
    });

    // 4️⃣ Encode everything as base64
    return res.json({
      encryptedKey: forge.util.encode64(encryptedKey),
      iv: forge.util.encode64(iv),
      encryptedMessage: forge.util.encode64(encryptedMessage),
      message: 'Data encrypted successfully'
    });

  } catch (err) {
    return res.status(500).json({
      error: 'Encryption failed',
      details: err.message
    });
  }
};





// exports.encryptDataFromMSDPEM = async (req, res) => {
//   try 
//   {
//     const publicKeyPem = fs.readFileSync('./cert/msdpublickey.pem', 'utf8');
//     const publicKey = forge.pki.publicKeyFromPem(publicKeyPem);
//     const messageStr = JSON.stringify(req.body || {});

//     if (!messageStr || messageStr === '{}') {
//       return res.status(400).json({ error: 'Request body is empty' });
//     }

//     let encryptedBase64;
//     try {
//       encryptedBase64 = forge.util.encode64(
//         publicKey.encrypt(messageStr, 'RSA-OAEP', {
//           md: forge.md.sha256.create(),
//           mgf1: { md: forge.md.sha1.create() }
//         })
//       );
//     } catch (rsaErr) {
//       return res.status(400).json({
//         error: 'RSA encryption failed',
//         details: rsaErr.message
//       });
//     }
//     return res.json({
//       VendorPaymentResp: encryptedBase64,
//       message: 'Data encrypted successfully'
//     });

//   } catch (err) {
//     return res.status(500).json({
//       error: 'Encryption failed',
//       details: err.message
//     });
//   }
// };



// exports.decryptData = async (req, res) => {
//   try {
//     const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');

//     const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
//     const certificate = forge.pki.certificateFromPem(certPem);

//     const { VendorPaymentResp } = req.body;
//     if (!VendorPaymentResp) return res.status(400).json({ error: 'Encrypted data not provided' });

//     // Decode Base64 → DER → ASN.1
//     const der = forge.util.decode64(VendorPaymentResp);
//     const asn1 = forge.asn1.fromDer(der);

//     // Parse PKCS#7
//     const p7 = forge.pkcs7.messageFromAsn1(asn1);

//     // Try to decrypt
//     try {
//       p7.decrypt(p7.recipients[0], privateKey, certificate);
//     } catch (decryptErr) {
//       console.error('Decryption failed:', decryptErr);
//       return res.status(400).json({ error: 'Decryption failed. Invalid or corrupted data.' });
//     }

//     if (!p7.content) {
//       return res.status(400).json({ error: 'Decrypted content is empty.' });
//     }

//     // Convert content to string and parse JSON
//     let decryptedContent;
//     try {
//       decryptedContent = JSON.parse(p7.content.toString('utf8'));
//     } catch (parseErr) {
//       console.error('Decrypted content is not valid JSON:', parseErr);
//       return res.status(400).json({ error: 'Decrypted content is not valid JSON.' });
//     }

//     // Success
//     return res.json({
//       ...decryptedContent,
//       message: 'Data decrypted successfully'
//     });

//   } catch (err) {
//     console.error('Unexpected error during decryption:', err);
//     return res.status(500).json({ error: 'Internal server error during decryption.' });
//   }
// };



//--Working code

// exports.decryptData = async (req, res) => {
//   try {
//     const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');

//     const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
//     const certificate = forge.pki.certificateFromPem(certPem);

//     const { encrypted } = req.body;
//     if (!encrypted) return res.status(400).json({ error: 'Encrypted data not provided' });

//     // Decode Base64 → DER → ASN.1
//     const der = forge.util.decode64(encrypted);
//     const asn1 = forge.asn1.fromDer(der);

//     // Parse PKCS#7
//     const p7 = forge.pkcs7.messageFromAsn1(asn1);

//     // Try to decrypt
//     try {
//       p7.decrypt(p7.recipients[0], privateKey, certificate);
//     } catch (decryptErr) {
//       console.error('Decryption failed:', decryptErr);
//       return res.status(400).json({ error: 'Decryption failed. Invalid or corrupted data.' });
//     }

//     if (!p7.content) {
//       return res.status(400).json({ error: 'Decrypted content is empty.' });
//     }

//     // Convert content to string
//     let decryptedContent = p7.content.toString('utf8');

//     // Parse JSON
//     try {
//       decryptedContent = JSON.parse(decryptedContent);
//     } catch (parseErr) {
//       console.error('Decrypted content is not valid JSON:', parseErr);
//       return res.status(400).json({ error: 'Decrypted content is not valid JSON.' });
//     }

//     // Success
//     return res.json({
//       decrypted: decryptedContent,
//       message: 'Data decrypted successfully'
//     });

//   } catch (err) {
//     console.error('Unexpected error during decryption:', err);
//     return res.status(500).json({ error: 'Internal server error during decryption.' });
//   }
// };

// exports.encryptData = async (req, res) => {
//   try {
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');
//     const certificate = forge.pki.certificateFromPem(certPem);

//     const { message } = req.body;
//     if (!message) return res.status(400).json({ error: 'Message is required' });

//     // Create PKCS#7 enveloped data
//     const p7 = forge.pkcs7.createEnvelopedData();
//     p7.addRecipient(certificate);
//     p7.content = forge.util.createBuffer(message, 'utf8');
//     p7.encrypt(); // defaults to AES-128-CBC

//     // Convert to DER (binary)
//     const der = forge.asn1.toDer(p7.toAsn1()).getBytes();

//     // Convert to Base64 string (like your API example)
//     const encryptedBase64 = forge.util.encode64(der);

//     return res.json({
//       encrypted: encryptedBase64,
//       message: 'Data encrypted successfully (PKCS#7)'
//     });

//   } catch (err) {
//     console.error('Encryption error:', err);
//     return res.status(500).json({ error: 'Encryption failed' });
//   }
// };








// Direct from local certificate
// exports.encryptData = async (req, res) => {
//   try {
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');
//     const certificate = forge.pki.certificateFromPem(certPem);
//     const publicKey = certificate.publicKey;

//     const { message } = req.body;

//     if (!message) {
//       return res.status(400).json({ error: 'Message is required' });
//     }

//     const encrypted = publicKey.encrypt(message, 'RSA-OAEP');
//     const encryptedBase64 = forge.util.encode64(encrypted);

//     return res.json({ encrypted: encryptedBase64 ,message:"Data encrypt successfully"});

//   } catch (err) {
//     console.error('Encryption error:', err);
//     return res.status(500).json({ error: 'Encryption failed' });
//   }
// };
// exports.decryptData = async (req, res) => {
//     try {

//         const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
//         const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

//         const { encrypted } = req.body;
//         if (!encrypted) {
//             return res.status(400).json({ error: 'Encrypted data not provided' });
//         }

//         const encryptedBytes = forge.util.decode64(encrypted);
//         const decrypted = privateKey.decrypt(encryptedBytes, 'RSA-OAEP');

//         res.json({ decrypted });
//     } catch (error) {
//         console.error('Decryption error:', error);
//         res.status(500).json({ error: 'Failed to decrypt data' });
//     }
// };

//---With AES

// exports.encryptData = async (req, res) => {
//   try {
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');
//     const certificate = forge.pki.certificateFromPem(certPem);
//     const publicKey = certificate.publicKey;

//     const { message } = req.body;
//     if (!message) return res.status(400).json({ error: 'Message is required' });

 
//     const plaintext = JSON.stringify(message);

//     const aesKey = forge.random.getBytesSync(32); 
//     const iv = forge.random.getBytesSync(16);   

//     const cipher = forge.cipher.createCipher('AES-CBC', aesKey);
//     cipher.start({ iv });
//     cipher.update(forge.util.createBuffer(plaintext, 'utf8'));
//     cipher.finish();
//     const encryptedData = cipher.output.getBytes();
//     const encryptedKey = publicKey.encrypt(aesKey, 'RSA-OAEP');

//     res.json({
//       encryptedKey: forge.util.encode64(encryptedKey),
//       iv: forge.util.encode64(iv),
//       data: forge.util.encode64(encryptedData),
//       message: 'Data encrypted successfully'
//     });
//   } catch (err) {
//     console.error('Encryption error:', err);
//     res.status(500).json({ error: 'Encryption failed' });
//   }
// };

// exports.decryptData = async (req, res) => {
//   try {
//     const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
//     const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

//     const { encryptedKey, iv, data } = req.body;
//     if (!encryptedKey || !iv || !data)
//       return res.status(400).json({ error: 'Encrypted payload incomplete' });

 
//     const encryptedKeyBytes = forge.util.decode64(encryptedKey);
//     const ivBytes = forge.util.decode64(iv);
//     const encryptedDataBytes = forge.util.decode64(data);


//     const aesKey = privateKey.decrypt(encryptedKeyBytes, 'RSA-OAEP');


//     const decipher = forge.cipher.createDecipher('AES-CBC', aesKey);
//     decipher.start({ iv: ivBytes });
//     decipher.update(forge.util.createBuffer(encryptedDataBytes));
//     const success = decipher.finish();

//     if (!success) return res.status(500).json({ error: 'AES decryption failed' });

//     const decryptedText = decipher.output.toString('utf8');
//     const decryptedJson = JSON.parse(decryptedText);

//     res.json({ decrypted: decryptedJson });
//   } catch (err) {
//     console.error('Decryption error:', err);
//     res.status(500).json({ error: 'Failed to decrypt data' });
//   }
// };


// // Max chunk size
// const MAX_CHUNK_SIZE = 190;

// exports.encryptData = async (req, res) => {
//   try {
//     const certPem = fs.readFileSync('./cert/star_ohb_co_om.pem', 'utf8');
//     const certificate = forge.pki.certificateFromPem(certPem);
//     const publicKey = certificate.publicKey;
//     const keyBits = publicKey.n.bitLength();
// console.log(`Key size: ${keyBits} bits`);
    

//     const { VendorPaymentReq } = req.body;
    
//     if (!VendorPaymentReq) return res.status(400).json({ error: 'Message is required' });

//     const plaintext = JSON.stringify(VendorPaymentReq);
//     const sizeInBytes = Buffer.byteLength(plaintext, 'utf8');

// console.log(`Plaintext size: ${sizeInBytes} bytes`);
//     const encryptedChunks = [];

//     for (let i = 0; i < plaintext.length; i += MAX_CHUNK_SIZE) {
//       const chunk = plaintext.slice(i, i + MAX_CHUNK_SIZE);
//       const encryptedChunk = publicKey.encrypt(chunk, 'RSA-OAEP');
//       encryptedChunks.push(forge.util.encode64(encryptedChunk));
//     }

//     res.json({
//       encrypted: encryptedChunks,
//       message: 'Data encrypted successfully'
//     });
//   } catch (err) {
//     console.error('Encryption error:', err);
//     res.status(500).json({ error: 'Encryption failed' });
//   }
// };

// exports.decryptData = async (req, res) => {
//   try {
//     const privateKeyPem = fs.readFileSync('./cert/ca_private_key.pem', 'utf8');
//     const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
//     const keyBits = privateKey.n.bitLength();
// console.log(`Key size: ${keyBits} bits`);

//     const { encrypted } = req.body;
//     if (!encrypted || !Array.isArray(encrypted))
//       return res.status(400).json({ error: 'Encrypted data must be an array' });

//     let decryptedText = '';
//     for (const chunk of encrypted) {
//       const bytes = forge.util.decode64(chunk);
//       decryptedText += privateKey.decrypt(bytes, 'RSA-OAEP');
//     }

//     const decryptedJson = JSON.parse(decryptedText);
//     res.json({ decrypted: decryptedJson });
//   } catch (err) {
//     console.error('Decryption error:', err);
//     res.status(500).json({ error: 'Failed to decrypt data' });
//   }
// };



