const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  gmail: { type: String, required: true },
  contactNo: { type: String, required: true },
  message: { type: String, default: '' },
  date: { type: String, required: true },
  time: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'completed', 'rejected', 'cancelled'],
    default: 'pending'
  },
  type: { type: String, default: 'meeting' },
  emailSent: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

meetingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Meeting', meetingSchema);
