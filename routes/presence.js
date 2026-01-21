const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const authMiddleware = require('../middleware/auth');
const Presence = require('../models/Presence');

// Get presence for couple (public - no auth needed)
router.get('/:coupleId', async (req, res) => {
  try {
    const presences = await Presence.find({ coupleId: req.params.coupleId });
    res.json(presences);
  } catch (err) {
    console.error('❌ Error fetching presence:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Update presence (authenticated)
router.post('/:coupleId/update', authMiddleware, async (req, res) => {
  try {
    const { coupleId } = req.params;
    const { status, socketId } = req.body;
    const role = req.role;

    if (!status || !['online', 'offline', 'away'].includes(status)) {
      return res.status(400).json({ 
        success: false,
        error: 'Invalid status. Must be: online, offline, or away' 
      });
    }

    // Atomic update with upsert
    const presence = await Presence.findOneAndUpdate(
      { coupleId, role },
      {
        $set: {
          status,
          socketId: socketId || null,
          lastSeen: new Date(),
          lastActivity: new Date()
        }
      },
      { 
        upsert: true, 
        new: true,
        runValidators: true 
      }
    );

    // Broadcast to couple room via Socket.IO
    const io = req.app.get('io');
    if (io && presence) {
      io.to(coupleId).emit('presence-updated', {
        coupleId: presence.coupleId,
        role: presence.role,
        status: presence.status,
        lastSeen: presence.lastSeen
      });
      console.log(`✅ ${role} → ${status} in ${coupleId}`);
    }

    res.status(200).json({
      success: true,
      presence
    });

  } catch (err) {
    console.error('❌ Presence update error:', err.message);
    res.status(500).json({ 
      success: false,
      error: err.message 
    });
  }
});

// Set offline (for beacon/logout) - Enhanced with token extraction
router.post('/:coupleId/offline', async (req, res) => {
  try {
    const { coupleId } = req.params;
    
    // Try to get token from Authorization header or request body
    let token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      token = req.body.token; // For beacon requests
    }
    
    if (!token) {
      return res.status(401).json({ 
        success: false,
        error: 'No token provided' 
      });
    }

    // Decode token to get role
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const role = decoded.role;

    // Set user offline
    const presence = await Presence.findOneAndUpdate(
      { coupleId, role },
      { 
        status: 'offline',
        lastSeen: new Date(),
        socketId: null
      },
      { new: true }
    );

    if (presence) {
      const io = req.app.get('io');
      if (io) {
        io.to(coupleId).emit('presence-updated', {
          coupleId: presence.coupleId,
          role: presence.role,
          status: 'offline',
          lastSeen: presence.lastSeen
        });
        console.log(`✅ ${role} set to offline in ${coupleId}`);
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error('❌ Failed to set offline:', err.message);
    res.status(500).json({ 
      success: false,
      error: err.message 
    });
  }
});

module.exports = router;