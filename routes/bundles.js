const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Bundle = require('../models/Bundle');
const MEM = require('../memoryStore');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

function memId() {
  return `mem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

router.get('/', async (req, res) => {
  try {
    if (!isDbOnline()) {
      return res.json((MEM.bundles || []).filter((b) => b.isActive !== false).sort((a, b) => (a.order || 0) - (b.order || 0)));
    }
    const bundles = await Bundle.find({ isActive: true }).sort({ order: 1, name: 1 });
    res.json(bundles);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/all', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) return res.json((MEM.bundles || []).sort((a, b) => (a.order || 0) - (b.order || 0)));
    const bundles = await Bundle.find().sort({ order: 1, name: 1 });
    res.json(bundles);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const { name, subtitle, items } = req.body;
    if (!name) return res.status(400).json({ error: 'Bundle name required' });
    const normalizedItems = Array.isArray(items) ? items.map((x) => String(x).trim()).filter(Boolean) : [];
    if (!isDbOnline()) {
      const exists = (MEM.bundles || []).find((b) => b.name.toLowerCase() === String(name).toLowerCase());
      if (exists) return res.status(400).json({ error: 'Bundle already exists' });
      const nextOrder = (MEM.bundles || []).length;
      const bundle = { _id: memId(), name, subtitle: subtitle || 'Bundle package', items: normalizedItems, isActive: true, order: nextOrder, isFeatured: false, createdAt: new Date(), updatedAt: new Date() };
      MEM.bundles = MEM.bundles || [];
      MEM.bundles.unshift(bundle);
      return res.status(201).json(bundle);
    }
    const count = await Bundle.countDocuments();
    const bundle = await Bundle.create({ name, subtitle: subtitle || 'Bundle package', items: normalizedItems, order: count, isFeatured: false });
    res.status(201).json(bundle);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.items && !Array.isArray(updates.items)) {
      updates.items = String(updates.items).split(',').map((x) => x.trim()).filter(Boolean);
    }
    if (!isDbOnline()) {
      const idx = (MEM.bundles || []).findIndex((b) => String(b._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Bundle not found' });
      MEM.bundles[idx] = { ...MEM.bundles[idx], ...updates, updatedAt: new Date() };
      return res.json(MEM.bundles[idx]);
    }
    const bundle = await Bundle.findByIdAndUpdate(req.params.id, { ...updates, updatedAt: Date.now() }, { new: true });
    if (!bundle) return res.status(404).json({ error: 'Bundle not found' });
    res.json(bundle);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.bundles = (MEM.bundles || []).filter((b) => String(b._id) !== String(req.params.id));
      return res.json({ message: 'Bundle deleted' });
    }
    await Bundle.findByIdAndDelete(req.params.id);
    res.json({ message: 'Bundle deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.patch('/reorder/all', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const orderIds = Array.isArray(req.body.orderIds) ? req.body.orderIds.map(String) : [];
    const featuredId = req.body.featuredId ? String(req.body.featuredId) : null;
    if (!orderIds.length) return res.status(400).json({ error: 'orderIds required' });

    if (!isDbOnline()) {
      MEM.bundles = MEM.bundles || [];
      const idSet = new Set(orderIds);
      MEM.bundles = MEM.bundles.map((bundle) => {
        const idx = orderIds.indexOf(String(bundle._id));
        return {
          ...bundle,
          order: idx === -1 ? (bundle.order || 0) : idx,
          isFeatured: featuredId ? String(bundle._id) === featuredId : false,
          updatedAt: new Date()
        };
      }).sort((a, b) => (a.order || 0) - (b.order || 0));
      // keep any unlisted bundles at the end
      const listed = MEM.bundles.filter((b) => idSet.has(String(b._id)));
      const unlisted = MEM.bundles.filter((b) => !idSet.has(String(b._id)));
      MEM.bundles = [...listed, ...unlisted];
      return res.json({ message: 'Bundle arrangement saved' });
    }

    await Promise.all(orderIds.map((id, idx) =>
      Bundle.findByIdAndUpdate(id, {
        order: idx,
        isFeatured: featuredId ? id === featuredId : false,
        updatedAt: Date.now()
      })
    ));
    if (!featuredId) {
      await Bundle.updateMany({}, { isFeatured: false, updatedAt: Date.now() });
    }
    res.json({ message: 'Bundle arrangement saved' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

