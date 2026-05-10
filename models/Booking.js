const mongoose = require('mongoose');

const vehicleServiceSchema = new mongoose.Schema({
  vehicleType: { type: String, required: true },
  bundle: { type: String, default: '' },
  services: [{ type: String }]
});

const bookingSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  contactNo: { type: String, required: true },
  vehicles: [vehicleServiceSchema],
  date: { type: String, required: true },
  time: { type: String, required: true },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'waiting', 'washing', 'drying', 'completed', 'rejected', 'cancelled'],
    default: 'pending'
  },
  type: { type: String, default: 'service' },
  emailSent: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

bookingSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);
