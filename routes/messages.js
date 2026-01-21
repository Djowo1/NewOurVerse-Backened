const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Message = require('../models/Message'); // Make sure this model exists
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');


// GET all messages for a couple
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const messages = await Message.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: 1 }); // Oldest first
    
    res.json(messages);
  } catch (err) {
    console.error('Error fetching messages:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST send new message
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { text, replyTo } = req.body;
    const { coupleId } = req.params;
    const sender = req.role;

    console.log('📥 New message request:', { coupleId, sender, text: text?.substring(0, 50) });

    // Validation
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message text is required' });
    }

    // Create message
    const message = new Message({
      coupleId,
      sender,
      text: text.trim(),
      replyTo: replyTo || null,
      delivered: false,
      read: false,
      createdAt: new Date()
    });

    await message.save();
    console.log('✅ Message saved:', message._id);

    // Emit to couple room
    const io = req.app.get('io');
    if (io) {
      io.to(coupleId).emit('new-message', message);
      console.log('📡 Message emitted to couple room:', coupleId);
    }

    // ✅ CREATE NOTIFICATION FOR PARTNER ONLY (NOT SENDER)
    try {
      const Notification = require('../models/Notification');
      const recipientRole = sender === 'boyfriend' ? 'girlfriend' : 'boyfriend';
      
      const notification = new Notification({
        coupleId,
        recipientRole,
        message: `💬 New message from ${sender}`,
        type: 'message',
        link: '/messages',
        read: false,
        createdAt: new Date()
      });

      await notification.save();
      console.log('✅ Notification created for:', recipientRole);

      // Emit notification
      if (io) {
        io.to(coupleId).emit('new-notification', notification);
        console.log('📡 Notification emitted');
      }
    } catch (notifErr) {
      console.error('⚠️ Failed to create notification (non-critical):', notifErr.message);
      // Don't fail the whole request if notification fails
    }

sendPushToPartner(req.params.coupleId, req.role, {
      title: `💬 Message from Partner`,
      body: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/messages',
      tag: 'new-message',
      requireInteraction: false,
      vibrate: [200, 100, 200]
    });


    res.status(201).json(message);
  } catch (err) {
    console.error('❌ Failed to send message:', err);
    res.status(500).json({ error: 'Failed to send message', details: err.message });
  }
});

// PATCH update message (for edit, reactions, read status)
router.patch('/:coupleId/:messageId', authMiddleware, async (req, res) => {
  try {
    const updates = req.body;

    const message = await Message.findByIdAndUpdate(
      req.params.messageId,
      updates,
      { new: true }
    );

    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    // ✅ Emit real-time event
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('message-updated', message);

    res.json(message);
  } catch (err) {
    console.error('Error updating message:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH mark message as read
router.patch('/:coupleId/:messageId/read', authMiddleware, async (req, res) => {
  try {
    const message = await Message.findByIdAndUpdate(
      req.params.messageId,
      { read: true },
      { new: true }
    );

    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    // ✅ Emit real-time event
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('message-updated', message);

    res.json(message);
  } catch (err) {
    console.error('Error marking message as read:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE message
router.delete('/:coupleId/:messageId', authMiddleware, async (req, res) => {
  try {
    await Message.findByIdAndDelete(req.params.messageId);

    // ✅ Emit real-time event
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('message-deleted', req.params.messageId);

    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting message:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;