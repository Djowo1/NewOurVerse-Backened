const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Memory = require('../models/Memory');
const { sendPushToPartner } = require('../utils/pushHelper');
const Notification = require('../models/Notification');


// ============ GET ALL MEMORIES ============
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const memories = await Memory.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(memories);
  } catch (err) {
    console.error('Failed to get memories:', err);
    res.status(500).json({ error: 'Failed to get memories' });
  }
});

// ============ CREATE MEMORY ============
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { title, url, notes, type, filename } = req.body;

    const memory = await Memory.create({
      coupleId: req.params.coupleId,
      title,
      url,
      filename,
      type,
      notes,
      uploader: req.role
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('memory-created', memory);

    // Notify partner
    const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';
    const notifMessage = type === 'link'
      ? `🔗 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} added a link: "${title}"`
      : `📸 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} uploaded a memory: "${title}"`;

    await Notification.create({
      coupleId: req.params.coupleId,
      recipientRole: partnerRole,
      message: notifMessage,
      link: '/memories/gallery', // Adjust to your memories page route
      type: 'info'
    });

    // Emit notification to partner
    const latestNotif = await Notification.findOne({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });

    if (latestNotif) io.to(req.params.coupleId).emit('new-notification', latestNotif);

    // Optional: Push notification
    sendPushToPartner(req.params.coupleId, req.role, {
      title: type === 'link' ? '🔗 New link added' : '📸 New memory uploaded',
      body: title,
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/memories/gallery',
      tag: 'memories',
      requireInteraction: true,
      vibrate: [200, 100, 200]
    });

    res.status(201).json(memory);

  } catch (err) {
    console.error('Error creating memory:', err);
    res.status(500).json({ error: err.message });
  }
});



// ============ RECORD VIEW (ONCE PER USER) ============
router.patch('/:coupleId/:memoryId/view', authMiddleware, async (req, res) => {
  try {
    const { memoryId } = req.params;
    const role = req.role;
    
    const memory = await Memory.findById(memoryId);

    if (!memory) {
      return res.status(404).json({ error: 'Memory not found' });
    }

    // ✅ Only add view if user hasn't viewed it yet
    const viewedBy = memory.viewedBy || [];
    
    if (!viewedBy.includes(role)) {
      viewedBy.push(role);
      memory.viewedBy = viewedBy;
      memory.views = viewedBy.length;
      await memory.save();
      
      console.log(`👁️ ${role} viewed memory: ${memoryId}, total views: ${memory.views}`);

      // Emit update
      const io = req.app.get('io');
      if (io) {
        io.to(req.params.coupleId).emit('memory-updated', memory);
      }

      return res.json(memory);
    } else {
      console.log(`ℹ️ ${role} already viewed memory: ${memoryId}`);
      return res.json(memory); // Already viewed
    }
  } catch (err) {
    console.error('Failed to record view:', err);
    res.status(500).json({ error: 'Failed to record view' });
  }
});

// ============ TOGGLE LIKE ============
router.patch('/:coupleId/:memoryId/like', authMiddleware, async (req, res) => {
  try {
    const { coupleId, memoryId } = req.params;
    const role = req.role;

    const memory = await Memory.findById(memoryId);

    if (!memory) {
      return res.status(404).json({ error: 'Memory not found' });
    }

    const likes = memory.likes || [];
    const index = likes.indexOf(role);
    
    if (index > -1) {
      likes.splice(index, 1); // Remove like
      console.log(`💔 ${role} unliked memory: ${memoryId}`);
    } else {
      likes.push(role); // Add like
      console.log(`❤️ ${role} liked memory: ${memoryId}`);
    }

    memory.likes = likes;
    memory.likeCount = likes.length;
    await memory.save();

    const io = req.app.get('io');
    if (io) {
      io.to(coupleId).emit('memory-updated', memory);
    }

    res.json(memory);
  } catch (err) {
    console.error('Failed to toggle like:', err);
    res.status(500).json({ error: 'Failed to toggle like' });
  }
});

// ============ DELETE MEMORY ============
router.delete('/:coupleId/:memoryId', authMiddleware, async (req, res) => {
  try {
    const memory = await Memory.findByIdAndDelete(req.params.memoryId);

    if (!memory) {
      return res.status(404).json({ error: 'Memory not found' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(req.params.coupleId).emit('memory-deleted', req.params.memoryId);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Failed to delete memory:', err);
    res.status(500).json({ error: 'Failed to delete memory' });
  }
});

module.exports = router;