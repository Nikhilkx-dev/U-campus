require('dotenv').config();
const mongoose = require('mongoose');
const Order = require('./models/Order');

async function test() {
  await mongoose.connect(process.env.MONGO_URI);
  const order = await Order.findOne().sort({ createdAt: -1 });
  console.log(JSON.stringify(order, null, 2));
  process.exit(0);
}

test();
