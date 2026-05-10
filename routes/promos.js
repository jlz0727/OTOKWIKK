const express = require('express');
const router = express.Router();
const Promo = require('../models/Promo');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

// Get all active promos (public)
router.get('/', async (req, res) => {
  try {
    const promos = await Promo.find({ isActive: true }).sort({ createdAt: -1 });
    res.json(promos);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get all promos including inactive (admin)
router.get('/all', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    const promos = await Promo.find().sort({ createdAt: -1 });
    res.json(promos);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Create promo
router.post('/', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    const { title, description, tag, imageData } = req.body;
    if (!title || !description) return res.status(400).json({ error: 'Title and description required' });
    
    const promo = await Promo.create({
      title, description, tag: tag || 'Announcement',
      imageData: imageData || '',
      createdBy: req.user.fullName || req.user.username
    });
    res.status(201).json(promo);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Update promo
router.patch('/:id', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    const promo = await Promo.findByIdAndUpdate(req.params.id, { ...req.body, updatedAt: Date.now() }, { new: true });
    if (!promo) return res.status(404).json({ error: 'Promo not found' });
    res.json(promo);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Delete promo
router.delete('/:id', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    await Promo.findByIdAndDelete(req.params.id);
    res.json({ message: 'Promo deleted' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
