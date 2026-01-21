// module.exports = router;
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const SpecialDate = require('../models/SpecialDate');
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');


// Get all special dates
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const dates = await SpecialDate.find({ coupleId: req.params.coupleId })
      .sort({ eventAt: 1 });
    res.json(dates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create special date
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { title, eventAt, location, notes } = req.body;

    const specialDate = await SpecialDate.create({
      coupleId: req.params.coupleId,
      title,
      eventAt,
      location,
      notes,
      uploader: req.role
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('special-date-created', specialDate);

    // Notification
    const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';
    await Notification.create({
      coupleId: req.params.coupleId,
      recipientRole: partnerRole,
      message: `📅 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} added a special date: "${title}"`,
      link: '/specialdates',
      type: 'info'
    });

    const notif = await Notification.findOne({ coupleId: req.params.coupleId }).sort({ createdAt: -1 });
    if (notif) io.to(req.params.coupleId).emit('new-notification', notif);

sendPushToPartner(req.params.coupleId, req.role, {
      title: '📅 New special date added',
      body: `Your Partner sent a new special-date"`,
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/specialdates',
      tag: 'special-dates',
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    });

    res.status(201).json(specialDate);
  } catch (err) {
    console.error('Error creating special date:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update special date
router.patch('/:coupleId/:dateId', authMiddleware, async (req, res) => {
  try {
    const { title, eventAt, location, notes } = req.body;

    const specialDate = await SpecialDate.findByIdAndUpdate(
      req.params.dateId,
      { title, eventAt, location, notes },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('special-date-updated', specialDate);

    res.json(specialDate);
  } catch (err) {
    console.error('Error updating special date:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete special date
router.delete('/:coupleId/:dateId', authMiddleware, async (req, res) => {
  try {
    await SpecialDate.findByIdAndDelete(req.params.dateId);

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('special-date-deleted', req.params.dateId);

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting special date:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;