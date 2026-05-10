const mongoose = require('mongoose');

const promoSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  tag: { type: String, default: 'Announcement' },
  imageUrl: { type: String, default: '' },
  imageData: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  createdBy: { type: String, default: 'Admin' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Promo', promoSchema);
