const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const MEM = require('../memoryStore');
const { authMiddleware } = require('../middleware/auth');

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

// Get notifications
router.get('/', authMiddleware, async (req, res) => {
  try {
    const filterRoles = [req.user.role, 'all'];
    if (!isDbOnline()) {
      const notifications = (MEM.notifications || [])
        .filter((n) => filterRoles.includes(n.targetRole))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 50);
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      return res.json({ notifications, unreadCount });
    }
    const filter = { targetRole: { $in: filterRoles } };
    const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(50);
    const unreadCount = await Notification.countDocuments({ ...filter, isRead: false });
    res.json({ notifications, unreadCount });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Mark as read
router.patch('/read', authMiddleware, async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.notifications = (MEM.notifications || []).map((n) =>
        [req.user.role, 'all'].includes(n.targetRole) ? { ...n, isRead: true } : n
      );
      return res.json({ message: 'All marked as read' });
    }
    await Notification.updateMany({ targetRole: { $in: [req.user.role, 'all'] }, isRead: false }, { isRead: true });
    res.json({ message: 'All marked as read' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/read', authMiddleware, async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.notifications = (MEM.notifications || []).map((n) =>
        String(n._id) === String(req.params.id) ? { ...n, isRead: true } : n
      );
      return res.json({ message: 'Marked as read' });
    }
    await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
    res.json({ message: 'Marked as read' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Delete by id
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.notifications = (MEM.notifications || []).filter((n) => String(n._id) !== String(req.params.id));
      return res.json({ message: 'Notification deleted' });
    }
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ message: 'Notification deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Clear notifications (optional ?type=booking|meeting|promo|system)
router.delete('/', authMiddleware, async (req, res) => {
  try {
    const type = req.query.type;
    if (!isDbOnline()) {
      MEM.notifications = (MEM.notifications || []).filter((n) => {
        const roleMatch = [req.user.role, 'all'].includes(n.targetRole);
        if (!roleMatch) return true;
        if (!type) return false;
        return n.type !== type;
      });
      return res.json({ message: 'Notifications cleared' });
    }
    const filter = { targetRole: { $in: [req.user.role, 'all'] } };
    if (type) filter.type = type;
    await Notification.deleteMany(filter);
    res.json({ message: 'Notifications cleared' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
