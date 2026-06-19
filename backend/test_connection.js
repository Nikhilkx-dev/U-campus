const mongoose = require('mongoose');
const dns = require('dns');
require('dotenv').config();

dns.setDefaultResultOrder('ipv4first');

const uri = process.env.MONGO_URI;
console.log('Connecting to:', uri);

mongoose.connect(uri)
  .then(() => {
    console.log('Connected successfully with IPv4 preference!');
    process.exit(0);
  })
  .catch(err => {
    console.error('Connection failed:');
    console.error(err);
    process.exit(1);
  });
