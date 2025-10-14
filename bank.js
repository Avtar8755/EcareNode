const fs = require('fs');
const forge = require('node-forge');

function encryptPKCS7(data, certPath) {
  // Load the certificate (not just the public key)
  const certPem = fs.readFileSync(certPath, 'utf8');
  const cert = forge.pki.certificateFromPem(certPem);

  const p7 = forge.pkcs7.createEnvelopedData();
  p7.content = forge.util.createBuffer(data, 'utf8');

  // Add recipient using the certificate
  p7.addRecipient(cert, {
    keyEncryptionAlgorithm: 'rsaes-oaep',
    keyEncryptionAlgorithmParams: {
      md: forge.md.sha256.create(),
      mgf1: { md: forge.md.sha256.create() }
    }
  });

  p7.encrypt({ contentEncryptionAlgorithm: 'aes256-cbc' });

  const derBytes = forge.asn1.toDer(p7.toAsn1()).getBytes();
  return Buffer.from(derBytes, 'binary').toString('hex');
}

// Example usage
const payload = JSON.stringify({ test: 'hello' });
const encryptedHex = encryptPKCS7(payload, './cert/msdpublickey.pem');
console.log(encryptedHex);
