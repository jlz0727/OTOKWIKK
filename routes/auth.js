const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');
const MEM = require('../memoryStore');

const JWT_SECRET = process.env.JWT_SECRET || 'otokwikk_jwt_secret_2025_ultra_secure';
const FALLBACK_USERS = {
  admin: { id: 'fallback-admin', username: 'admin', fullName: 'System Administrator', role: 'admin', password: 'admin123' },
  staff: { id: 'fallback-staff', username: 'staff', fullName: 'Staff Account', role: 'staff', password: 'staff123' }
};
let fallbackAdminPassword = 'admin123';

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

// Customer Login (Name + Contact)
router.post('/customer-login', async (req, res) => {
  try {
    const rawFullName = req.body.fullName;
    const rawContactNo = req.body.contactNo;
    const fullName = String(rawFullName || '').trim();
    const contactNo = String(rawContactNo || '').trim();
    if (!fullName || !contactNo) {
      return res.status(400).json({ error: 'Full name and contact number required' });
    }
    if (!/^\d{11}$/.test(contactNo)) {
      return res.status(400).json({ error: 'Contact number must be exactly 11 digits.' });
    }

    const normalizedName = fullName.toLowerCase();
    if (!isDbOnline()) {
      const existingCustomer = MEM.customers.find((c) => c.contactNo === contactNo);
      if (existingCustomer && existingCustomer.fullName.toLowerCase() !== normalizedName) {
        return res.status(409).json({ error: 'Contact number already registered. Please use the number owner\'s name or use a different contact number.' });
      }
      const user = existingCustomer || { id: `offline-${Date.now()}`, fullName, contactNo, role: 'customer' };
      if (!existingCustomer) MEM.customers.push(user);
      const token = jwt.sign(
        { id: user.id, fullName: user.fullName, contactNo: user.contactNo, role: 'customer' },
        JWT_SECRET, { expiresIn: '24h' }
      );
      return res.json({ token, user });
    }

    const existingContact = await User.findOne({ contactNo });
    let user;
    if (existingContact) {
      const sameName = String(existingContact.fullName).trim().toLowerCase() === normalizedName;
      if (!sameName || existingContact.role !== 'customer') {
        return res.status(409).json({ error: 'Contact number already registered. Please use the number owner\'s name or use a different contact number.' });
      }
      user = existingContact;
    } else {
      user = await User.create({ fullName, contactNo, role: 'customer' });
    }
    
    const token = jwt.sign(
      { id: user._id, fullName: user.fullName, contactNo: user.contactNo, role: 'customer' },
      JWT_SECRET, { expiresIn: '24h' }
    );
    
    res.json({ token, user: { id: user._id, fullName: user.fullName, contactNo: user.contactNo, role: 'customer' } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Staff/Admin Login (Username + Password)
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }
    
    if (!isDbOnline()) {
      const memStaff = MEM.staff.find((s) => s.username === username);
      if (memStaff) {
        if (!memStaff.isActive) return res.status(401).json({ error: 'Account is disabled' });
        const ok = await bcrypt.compare(password, memStaff.password);
        if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
        const token = jwt.sign(
          { id: memStaff._id, username: memStaff.username, fullName: memStaff.fullName, role: 'staff' },
          JWT_SECRET, { expiresIn: '24h' }
        );
        return res.json({ token, user: { id: memStaff._id, username: memStaff.username, fullName: memStaff.fullName, role: 'staff' } });
      }
      const fallback =
        username === 'admin'
          ? { ...FALLBACK_USERS.admin, password: fallbackAdminPassword }
          : username === 'staff'
            ? FALLBACK_USERS.staff
            : null;
      if (!fallback || fallback.password !== password) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const token = jwt.sign(
        { id: fallback.id, username: fallback.username, fullName: fallback.fullName, role: fallback.role },
        JWT_SECRET, { expiresIn: '24h' }
      );
      return res.json({ token, user: { id: fallback.id, username: fallback.username, fullName: fallback.fullName, role: fallback.role } });
    }

    const user = await User.findOne({ username, role: { $in: ['staff', 'admin'] } });
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    if (!user.isActive) return res.status(401).json({ error: 'Account is disabled' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    
    const token = jwt.sign(
      { id: user._id, username: user.username, fullName: user.fullName, role: user.role },
      JWT_SECRET, { expiresIn: '24h' }
    );
    
    res.json({ token, user: { id: user._id, username: user.username, fullName: user.fullName, role: user.role } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Verify token
router.get('/verify', (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ valid: true, user: decoded });
  } catch (e) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

// Admin password change
router.patch('/change-password', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const { username, currentPassword, newPassword } = req.body;
    if (!username || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from current password' });
    }

    if (!isDbOnline()) {
      if (username !== 'admin') return res.status(404).json({ error: 'Admin account not found' });
      if (currentPassword !== fallbackAdminPassword) return res.status(401).json({ error: 'Current password is incorrect' });
      fallbackAdminPassword = newPassword;
      return res.json({ message: 'Password changed successfully (offline mode)' });
    }

    const user = await User.findOne({ _id: req.user.id, username, role: 'admin' });
    if (!user) return res.status(404).json({ error: 'Admin account not found' });

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
