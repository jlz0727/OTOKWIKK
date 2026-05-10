const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Service = require('../models/Service');
const MEM = require('../memoryStore');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

function memId() {
  return `mem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Get all active services (public)
router.get('/', async (req, res) => {
  try {
    if (!isDbOnline()) return res.json((MEM.services || []).filter((s) => s.isActive !== false));
    const services = await Service.find({ isActive: true }).sort({ name: 1 });
    res.json(services);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Get all services including disabled (admin)
router.get('/all', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) return res.json(MEM.services || []);
    const services = await Service.find().sort({ name: 1 });
    res.json(services);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Add service
router.post('/', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const { name, category } = req.body;
    if (!name) return res.status(400).json({ error: 'Service name required' });
    if (!isDbOnline()) {
      MEM.services = MEM.services || [];
      const exists = MEM.services.find((s) => s.name.toLowerCase() === String(name).toLowerCase());
      if (exists) return res.status(400).json({ error: 'Service already exists' });
      const service = { _id: memId(), name, category: category || 'General', isActive: true, createdAt: new Date(), updatedAt: new Date() };
      MEM.services.unshift(service);
      return res.status(201).json(service);
    }
    const service = await Service.create({ name, category: category || 'General' });
    res.status(201).json(service);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Toggle service active/inactive
router.patch('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      const idx = (MEM.services || []).findIndex((s) => String(s._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Service not found' });
      MEM.services[idx] = { ...MEM.services[idx], ...req.body, updatedAt: new Date() };
      return res.json(MEM.services[idx]);
    }
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(service);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Delete service
router.delete('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.services = (MEM.services || []).filter((s) => String(s._id) !== String(req.params.id));
      return res.json({ message: 'Service deleted' });
    }
    await Service.findByIdAndDelete(req.params.id);
    res.json({ message: 'Service deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
