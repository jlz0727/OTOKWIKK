const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, unique: true, sparse: true },
  password: { type: String },
  fullName: { type: String, required: true },
  contactNo: { type: String, required: true, unique: true },
  role: { type: String, enum: ['customer', 'staff', 'admin'], default: 'customer' },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

userSchema.index({ contactNo: 1 }, { unique: true });

module.exports = mongoose.model('User', userSchema);
