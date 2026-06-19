require('dotenv').config();
const mongoose = require('mongoose');
const { getVendorOrders } = require('./services/orderService');

async function test() {
  await mongoose.connect(process.env.MONGO_URI);
  const result = await getVendorOrders('outlet-1777751777506');
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

test();
