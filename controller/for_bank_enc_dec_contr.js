const fs = require('fs');
const forge = require('node-forge');
const { DefaultAzureCredential } = require('@azure/identity');
const { SecretClient } = require('@azure/keyvault-secrets');
require('dotenv').config();

const credential = new DefaultAzureCredential();
const vaultUrl = process.env.KEY_VAULT_URL;
const publicKeySecretName = process.env.AZURE_PUBLIC_KEY_NAME;
const secretClient = new SecretClient(vaultUrl, credential);


exports.encryptData = async (req, res) => {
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

exports.decryptData = async (req, res) => {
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

// Direct from local certificate
exports.encryptDataFromFileCert = async (req, res) => {
  try {
    const certPem = fs.readFileSync('./cert/combined.pem', 'utf8');
    const certificate = forge.pki.certificateFromPem(certPem);
    const publicKey = certificate.publicKey;

    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const encrypted = publicKey.encrypt(message, 'RSA-OAEP');
    const encryptedBase64 = forge.util.encode64(encrypted);

    return res.json({ encrypted: encryptedBase64 ,message:"Data encrypt successfully"});

  } catch (err) {
    console.error('Encryption error:', err);
    return res.status(500).json({ error: 'Encryption failed' });
  }
};
exports.decryptDataFromFile = async (req, res) => {
    try {

        const privateKeyPem = fs.readFileSync('./cert/key.pem', 'utf8');
        const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);

        const { encrypted } = req.body;
        if (!encrypted) {
            return res.status(400).json({ error: 'Encrypted data not provided' });
        }

        const encryptedBytes = forge.util.decode64(encrypted);
        const decrypted = privateKey.decrypt(encryptedBytes, 'RSA-OAEP');

        res.json({ decrypted });
    } catch (error) {
        console.error('Decryption error:', error);
        res.status(500).json({ error: 'Failed to decrypt data' });
    }
};
