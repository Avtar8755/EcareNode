const crypto = require('crypto');

const key = Buffer.from('Ehm$dhEEr@jsh@rm@2025%11N@vEM#ER', 'utf8');
const iv = Buffer.from('E^MS%#$$R@j@$H@0', 'utf8');


function encrypt(text) {
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return encrypted;
}

function decrypt(encryptedText) {
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encryptedText, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

module.exports = { encrypt, decrypt };
