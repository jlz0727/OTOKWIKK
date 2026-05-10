const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const Meeting = require('../models/Meeting');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');
const GEMINI_KEY = process.env.GEMINI_API_KEY;

router.get('/', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    const now = new Date();
    const period = String(req.query.period || 'daily').toLowerCase();
    const completedBookings = await Booking.find({ status: 'completed' });

    const formatDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const bookingCalendarDate = (booking) => {
      if (booking.date) {
        const d = new Date(booking.date);
        if (!Number.isNaN(d.getTime())) return d;
      }
      return new Date(booking.updatedAt || booking.createdAt || Date.now());
    };

    const getKeyAndLabel = (date) => {
      const d = new Date(date);
      if (period === 'weekly') {
        const start = new Date(d);
        const day = start.getDay();
        const diff = day === 0 ? -6 : 1 - day;
        start.setDate(start.getDate() + diff);
        return { key: formatDate(start), label: `Week of ${start.toLocaleDateString()}` };
      }
      if (period === 'monthly') {
        return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString('en-US', { month: 'short', year: 'numeric' }) };
      }
      if (period === 'yearly') {
        return { key: String(d.getFullYear()), label: String(d.getFullYear()) };
      }
      return { key: formatDate(d), label: d.toLocaleDateString() };
    };

    const chartMap = new Map();
    let totalAccomplishedServices = 0;
    let totalAccomplishedBundles = 0;

    completedBookings.forEach((booking) => {
      const { key, label } = getKeyAndLabel(bookingCalendarDate(booking));
      if (!chartMap.has(key)) {
        chartMap.set(key, { label, services: 0, bundles: 0 });
      }
      const slot = chartMap.get(key);
      (booking.vehicles || []).forEach((vehicle) => {
        const serviceCount = Array.isArray(vehicle.services) ? vehicle.services.filter(Boolean).length : 0;
        const bundleCount = vehicle.bundle ? 1 : 0;
        slot.services += serviceCount;
        slot.bundles += bundleCount;
        totalAccomplishedServices += serviceCount;
        totalAccomplishedBundles += bundleCount;
      });
    });

    const timeline = [...chartMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, value]) => value);

    let businessInsight = `- Completed services: ${totalAccomplishedServices}\n- Completed bundles: ${totalAccomplishedBundles}\n- Trend periods tracked: ${timeline.length}`;
    if (GEMINI_KEY) {
      try {
        const prompt = `Create 3 concise business bullets from this completed-work data:
Time grouping: ${period}
Accomplished services: ${totalAccomplishedServices}
Accomplished bundles: ${totalAccomplishedBundles}
Points: ${timeline.map((t) => `${t.label}: S${t.services}/B${t.bundles}`).join(', ') || 'No completed data'}`;

        const aiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        const aiData = await aiRes.json();
        businessInsight = aiData?.candidates?.[0]?.content?.parts?.[0]?.text || businessInsight;
      } catch (e) {
        // Keep generated fallback insight always available.
      }
    }

    res.json({
      period,
      completedBookingCount: completedBookings.length,
      totalAccomplishedServices,
      totalAccomplishedBundles,
      timeline,
      businessInsight
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
