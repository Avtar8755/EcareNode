const Queue = require("bull");
require('dotenv').config()

const mailQueue = new Queue("mail-queue", {
  redis: {
    host: process.env.REDIS_HOST,
    port: process.env.REDIS_PORT,
  },
});

module.exports = mailQueue;
