const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const LoveLetter = require('../models/LoveLetter');
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');


// Get all love letters
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const loveLetters = await LoveLetter.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(loveLetters);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create new love letter
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { title, body, preview, unlockAt } = req.body;

    const loveLetter = await LoveLetter.create({
      coupleId: req.params.coupleId,
      title,
      body,
      preview,
      unlockAt,
      uploader: req.role,
      replies: []
    });

    // ✅ Emit with correct event name
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('new-letter', loveLetter);

    // Create notification for partner
    const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';
    await Notification.create({
      coupleId: req.params.coupleId,
      recipientRole: partnerRole,
      message: `💌 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} sent a love letter: "${title}"`,
      link: '/letters',
      type: 'info'
    });

const notif = await Notification.findOne({ coupleId: req.params.coupleId }).sort({ createdAt: -1 });
if (notif) io.to(req.params.coupleId).emit('new-notification', notif);


  sendPushToPartner(req.params.coupleId, req.role, {
      title: '💌 New Love Letter',
      body: `Your Partner sent you: "${title}"`,
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/letters',
      tag: 'love-letter',
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    });


    res.status(201).json(loveLetter);
  } catch (err) {
    console.error('Error creating love letter:', err);
    res.status(500).json({ error: err.message });
  }
});


// Update love letter (for editing)
router.patch('/:coupleId/:letterId', authMiddleware, async (req, res) => {
  try {
    const { body, preview } = req.body;

    const loveLetter = await LoveLetter.findByIdAndUpdate(
      req.params.letterId,
      { body, preview },
      { new: true }
    );

    // ✅ Emit with correct event name
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('letter-updated', loveLetter);

    res.json(loveLetter);
  } catch (err) {
    console.error('Error updating love letter:', err);
    res.status(500).json({ error: err.message });
  }
});

// Add reply to a love letter
router.post('/:coupleId/:letterId/reply', authMiddleware, async (req, res) => {
  try {
    const { text } = req.body;

    const loveLetter = await LoveLetter.findByIdAndUpdate(
      req.params.letterId,
      {
        $push: {
          replies: {
            text,
            sender: req.role,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    // ✅ Emit updated letter
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('letter-updated', loveLetter);

    res.json(loveLetter);
  } catch (err) {
    console.error('Error replying to love letter:', err);
    res.status(500).json({ error: err.message });
  }
});

// Delete love letter
router.delete('/:coupleId/:letterId', authMiddleware, async (req, res) => {
  try {
    await LoveLetter.findByIdAndDelete(req.params.letterId);

    // ✅ Emit with correct event name
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('letter-deleted', req.params.letterId);

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting love letter:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;