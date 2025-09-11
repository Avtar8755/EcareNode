const mongoose = require('mongoose')
require('dotenv').config()

const connectDataBase = async () => {
    try {
        await mongoose.connect(process.env.DB_CONNECT);

    } catch (err) {
        console.error("MongoDB Connection Error:", err.message);
        process.exit(1);


    }

}

module.exports = connectDataBase;