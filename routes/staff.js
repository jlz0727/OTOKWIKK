const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const MEM = require('../memoryStore');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

function memId() {
  return `mem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Get all staff accounts
router.get('/', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      return res.json(MEM.staff.map(({ password, ...rest }) => rest));
    }
    const staff = await User.find({ role: 'staff' }).select('-password').sort({ createdAt: -1 });
    res.json(staff);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Create staff account
router.post('/', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const { username, password, fullName, contactNo } = req.body;
    if (!username || !password || !fullName) return res.status(400).json({ error: 'All fields required' });
    const hash = await bcrypt.hash(password, 10);
    if (!isDbOnline()) {
      const exists = MEM.staff.find((s) => s.username === username);
      if (exists) return res.status(400).json({ error: 'Username already exists' });
      const user = { _id: memId(), username, password: hash, fullName, contactNo: contactNo || '', role: 'staff', isActive: true, createdAt: new Date() };
      MEM.staff.unshift(user);
      return res.status(201).json({ id: user._id, username: user.username, fullName: user.fullName, role: 'staff' });
    }

    const exists = await User.findOne({ username });
    if (exists) return res.status(400).json({ error: 'Username already exists' });
    const user = await User.create({ username, password: hash, fullName, contactNo: contactNo || '', role: 'staff' });
    res.status(201).json({ id: user._id, username: user.username, fullName: user.fullName, role: 'staff' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Update staff
router.patch('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.password) { updates.password = await bcrypt.hash(updates.password, 10); }
    if (!isDbOnline()) {
      const idx = MEM.staff.findIndex((s) => String(s._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Staff not found' });
      MEM.staff[idx] = { ...MEM.staff[idx], ...updates };
      const { password, ...rest } = MEM.staff[idx];
      return res.json(rest);
    }
    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
    res.json(user);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Delete staff
router.delete('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.staff = MEM.staff.filter((s) => String(s._id) !== String(req.params.id));
      return res.json({ message: 'Staff account deleted' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Staff account deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
