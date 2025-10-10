const mongoose = require('mongoose');
const connectDataBase = require('./config/dbconfig'); // update path
require('dotenv').config();

// PaymentHistory model
const PaymentHistory = mongoose.model('PaymentHistory', new mongoose.Schema({}, { strict: false }));

async function fixIndexes() {
  try {
    await connectDataBase();

    // 1️⃣ Get all indexes on the PaymentHistory collection
    const indexes = await PaymentHistory.collection.indexes();

    // 2️⃣ Find the old unique index on transaction_number
    const txnIndex = indexes.find(
      idx => idx.key && idx.key.transaction_number === 1 && idx.unique
    );

    // 3️⃣ Drop it if it exists
    if (txnIndex) {
      await PaymentHistory.collection.dropIndex(txnIndex.name);
      console.log(`✅ Dropped old unique index: ${txnIndex.name}`);
    } else {
      console.log('ℹ️ No unique index found on transaction_number');
    }

    // 4️⃣ (Optional) Create a partial unique index that only applies when transaction_number is not null
    await PaymentHistory.collection.createIndex(
      { transaction_number: 1 },
      { unique: true, partialFilterExpression: { transaction_number: { $type: "string" } } }
    );

    console.log('✅ Partial unique index created for non-null transaction_number');

    await mongoose.disconnect();
    console.log('🔌 MongoDB disconnected');
  } catch (err) {
    console.error('❌ Error fixing indexes:', err);
  }
}

fixIndexes();
