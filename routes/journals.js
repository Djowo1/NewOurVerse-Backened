const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Journal = require('../models/Journal');
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');


// Get all journals
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const journals = await Journal.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(journals);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create journal
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { title, mood, body, shared } = req.body;

    const journal = await Journal.create({
      coupleId: req.params.coupleId,
      title,
      mood,
      body,
      shared,
      uploader: req.role
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('journal-created', journal);

    if (shared) {
      const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';
      await Notification.create({
        coupleId: req.params.coupleId,
        recipientRole: partnerRole,
        message: `📖 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} shared a journal entry`,
        link: '/journal',
        type: 'info'
      });

      const notif = await Notification.findOne({ coupleId: req.params.coupleId }).sort({ createdAt: -1 });
      if (notif) io.to(req.params.coupleId).emit('new-notification', notif);
    }

     sendPushToPartner(req.params.coupleId, req.role, {
      title: '💌 New Love journal',
      body: `Your Partner sent you a new love journal"`,
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/journal',
      tag: 'journal',
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    });

    res.status(201).json(journal);
  } catch (err) {
    console.error('Error creating journal:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update journal
router.patch('/:coupleId/:journalId', authMiddleware, async (req, res) => {
  try {
    const { title, mood, body, shared } = req.body;

    const journal = await Journal.findByIdAndUpdate(
      req.params.journalId,
      { title, mood, body, shared },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('journal-updated', journal);

    res.json(journal);
  } catch (err) {
    console.error('Error updating journal:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete journal
router.delete('/:coupleId/:journalId', authMiddleware, async (req, res) => {
  try {
    await Journal.findByIdAndDelete(req.params.journalId);

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('journal-deleted', req.params.journalId);

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting journal:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;