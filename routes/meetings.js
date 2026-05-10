const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Meeting = require('../models/Meeting');
const Notification = require('../models/Notification');
const MEM = require('../memoryStore');
const User = require('../models/User');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');
const { sendMeetingEmail } = require('../utils/emailNotifications');

const MEETING_HOURS = { start: 8, end: 18 };
const ACTIVE_STATUSES = ['pending', 'confirmed'];

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

function memId() {
  return `mem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function parseDateTime(dateStr, timeStr) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  const timeMatch = String(timeStr || '').trim().match(/^(\d{1,2}):00\s?(AM|PM)$/i);
  if (!timeMatch) return null;

  let hour = Number(timeMatch[1]);
  const suffix = timeMatch[2].toUpperCase();
  if (hour < 1 || hour > 12) return null;
  if (suffix === 'PM' && hour !== 12) hour += 12;
  if (suffix === 'AM' && hour === 12) hour = 0;

  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0, 0);
}

function isAllowedMeetingHour(timeStr) {
  const schedule = parseDateTime(new Date().toDateString(), timeStr);
  if (!schedule) return false;
  const hour = schedule.getHours();
  return hour >= MEETING_HOURS.start && hour <= MEETING_HOURS.end;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

async function purgeExpiredMeetings() {
  if (!isDbOnline()) {
    const now = new Date();
    MEM.meetings = MEM.meetings.filter((m) => {
      if (!ACTIVE_STATUSES.includes(m.status)) return true;
      const scheduleDate = parseDateTime(m.date, m.time);
      return !(scheduleDate && scheduleDate < now);
    });
    return;
  }

  const meetings = await Meeting.find({ status: { $in: ACTIVE_STATUSES } });
  const now = new Date();
  const expiredIds = meetings
    .filter((meeting) => {
      const scheduleDate = parseDateTime(meeting.date, meeting.time);
      return scheduleDate && scheduleDate < now;
    })
    .map((meeting) => meeting._id);

  if (expiredIds.length) {
    await Meeting.deleteMany({ _id: { $in: expiredIds } });
  }
}

async function createMeetingRecord(req, res, options = {}) {
  try {
    const { fullName, gmail, contactNo, date, time, message } = req.body;
    if (!fullName || !gmail || !contactNo || !date || !time) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (!isValidEmail(gmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const scheduleDate = parseDateTime(date, time);
    if (!scheduleDate) {
      return res.status(400).json({ error: 'Invalid date or time format.' });
    }
    if (scheduleDate < new Date()) {
      return res.status(400).json({ error: 'Past schedules are not allowed.' });
    }
    if (!isAllowedMeetingHour(time)) {
      return res.status(400).json({ error: 'Meeting time must be between 8:00 AM and 6:00 PM only.' });
    }

    const normalizedName = String(fullName).trim().toLowerCase();
    if (isDbOnline()) {
      const existingContact = await User.findOne({ contactNo });
      if (existingContact) {
        const sameName = String(existingContact.fullName).trim().toLowerCase() === normalizedName;
        if (!sameName || existingContact.role !== 'customer') {
          return res.status(409).json({ error: 'Contact number already registered. Please use the number owner\'s name or use a different contact number.' });
        }
      } else {
        await User.create({ fullName: String(fullName).trim(), contactNo, role: 'customer' });
      }
    } else {
      const existingCustomer = MEM.customers.find((c) => c.contactNo === contactNo);
      if (existingCustomer && existingCustomer.fullName.toLowerCase() !== normalizedName) {
        return res.status(409).json({ error: 'Contact number already registered. Please use the number owner\'s name or use a different contact number.' });
      } else if (!existingCustomer) {
        MEM.customers.push({ id: `offline-${Date.now()}`, fullName: String(fullName).trim(), contactNo, role: 'customer' });
      }
    }

    await purgeExpiredMeetings();

    // Check for double booking
    const existing = isDbOnline()
      ? await Meeting.findOne({ date, time, status: { $nin: ['rejected', 'cancelled'] } })
      : (MEM.meetings || []).find((m) => m.date === date && m.time === time && !['rejected', 'cancelled'].includes(m.status));
    if (existing) {
      return res.status(400).json({ error: 'This time slot is already booked. Please choose another.' });
    }

    let meeting;
    if (isDbOnline()) {
      meeting = await Meeting.create({
        fullName,
        gmail,
        contactNo,
        date,
        time,
        message: String(message || '').trim(),
        type: 'meeting',
        status: options.forceStatus || 'pending',
        emailSent: false
      });
    } else {
      meeting = {
        _id: memId(),
        fullName,
        gmail,
        contactNo,
        date,
        time,
        message: String(message || '').trim(),
        type: 'meeting',
        status: options.forceStatus || 'pending',
        emailSent: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      MEM.meetings.unshift(meeting);
    }

    const emailSent = await sendMeetingEmail(meeting);
    meeting.emailSent = emailSent;
    if (isDbOnline() && meeting?.save) await meeting.save();

    // Create notification
    const notifPayload = {
      type: 'meeting',
      title: 'New Meeting Request',
      message: `${fullName} requested a meeting for ${date} at ${time}`,
      targetRole: 'all',
      relatedId: meeting._id
    };
    if (isDbOnline()) await Notification.create(notifPayload);
    else MEM.notifications.unshift({ ...notifPayload, _id: memId(), isRead: false, createdAt: new Date() });

    res.status(201).json(meeting);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

// Public/customer-created meeting -> pending
router.post('/', async (req, res) => createMeetingRecord(req, res));

// Admin manual meeting -> auto-confirmed
router.post('/internal', authMiddleware, roleMiddleware('admin'), async (req, res) =>
  createMeetingRecord(req, res, { forceStatus: 'confirmed' })
);

// Get all meetings
router.get('/', authMiddleware, async (req, res) => {
  try {
    await purgeExpiredMeetings();
    const { status, date } = req.query;
    let filter = {};
    if (status && status !== 'all') filter.status = status;
    if (date) filter.date = date;
    
    if (!isDbOnline()) {
      let items = [...MEM.meetings];
      if (status && status !== 'all') items = items.filter((m) => m.status === status);
      if (date) items = items.filter((m) => m.date === date);
      return res.json(items);
    }

    const meetings = await Meeting.find(filter).sort({ createdAt: -1 });
    res.json(meetings);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get meeting slot availability
router.get('/slots/:date', async (req, res) => {
  try {
    await purgeExpiredMeetings();
    if (!isDbOnline()) {
      const bookedSlots = MEM.meetings
        .filter((m) => m.date === req.params.date && !['rejected', 'cancelled'].includes(m.status))
        .map((m) => m.time);
      return res.json(bookedSlots);
    }
    const meetings = await Meeting.find({
      date: req.params.date,
      status: { $nin: ['rejected', 'cancelled'] }
    });
    const bookedSlots = meetings.map(m => m.time);
    res.json(bookedSlots);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Update meeting status
router.patch('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      const { status } = req.body;
      const idx = MEM.meetings.findIndex((m) => String(m._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Meeting not found' });
      MEM.meetings[idx].status = status;
      MEM.meetings[idx].updatedAt = new Date();
      return res.json(MEM.meetings[idx]);
    }
    const { status } = req.body;
    const meeting = await Meeting.findByIdAndUpdate(req.params.id, { status, updatedAt: Date.now() }, { new: true });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });
    res.json(meeting);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Delete meeting
router.delete('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.meetings = MEM.meetings.filter((m) => String(m._id) !== String(req.params.id));
      return res.json({ message: 'Meeting deleted' });
    }
    await Meeting.findByIdAndDelete(req.params.id);
    res.json({ message: 'Meeting deleted' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
