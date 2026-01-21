const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Notification = require('../models/Notification');

// Get all notifications
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const notifications = await Notification.find({
      coupleId: req.params.coupleId,
      recipientRole: req.role
    }).sort({ createdAt: -1 });
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get unread count
router.get('/:coupleId/unread', authMiddleware, async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      coupleId: req.params.coupleId,
      recipientRole: req.role,
      read: false
    });
    res.json({ unread: count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark as read
router.post('/:coupleId/:notificationId/read', authMiddleware, async (req, res) => {
  try {
    const notification = await Notification.findByIdAndUpdate(
      req.params.notificationId,
      { read: true },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('notification-read', notification);

    res.json(notification);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark all as read (for auto-read on page visit)
router.post('/:coupleId/mark-all-read', authMiddleware, async (req, res) => {
  try {
    await Notification.updateMany(
      {
        coupleId: req.params.coupleId,
        recipientRole: req.role,
        read: false
      },
      { read: true }
    );

    const notifications = await Notification.find({
      coupleId: req.params.coupleId,
      recipientRole: req.role
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('all-notifications-read', req.role);

    res.json({ success: true, updated: notifications.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete notification
router.delete('/:coupleId/:notificationId', authMiddleware, async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.notificationId);

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('notification-deleted', req.params.notificationId);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;