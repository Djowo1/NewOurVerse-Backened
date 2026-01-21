const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const GameSession = require('../models/GameSession');
const GameResult = require('../models/GameResult');
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');


// Get all game sessions
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const sessions = await GameSession.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single session
router.get('/:coupleId/:sessionId', authMiddleware, async (req, res) => {
  try {
    const session = await GameSession.findById(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create game session
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { type } = req.body;

    const players = new Map();
    players.set(req.role, { ready: false, score: 0, joinedAt: new Date() });

    const session = await GameSession.create({
      coupleId: req.params.coupleId,
      type,
      state: 'waiting',
      players,
      meta: {},
      chat: [],
      results: null
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-created', session);

    // Notification
    const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';
    await Notification.create({
      coupleId: req.params.coupleId,
      recipientRole: partnerRole,
      message: `🎮 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} created a ${type} game!`,
      link: '/games',
      type: 'info'
    });

    const notif = await Notification.findOne({ coupleId: req.params.coupleId }).sort({ createdAt: -1 });
    if (notif) io.to(req.params.coupleId).emit('new-notification', notif);


    sendPushToPartner(req.params.coupleId, req.role, {
      title: '🎮 New game session created',
      body: `Your Partner created a new game session"`,
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/games',
      tag: 'games',
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    });


    res.status(201).json(session);
  } catch (err) {
    console.error('Error creating game session:', err);
    res.status(500).json({ error: err.message });
  }
});

// Join session
router.patch('/:coupleId/:sessionId/join', authMiddleware, async (req, res) => {
  try {
    const session = await GameSession.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (!session.players.has(req.role)) {
      session.players.set(req.role, { ready: false, score: 0, joinedAt: new Date() });
      await session.save();
    }

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-updated', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle ready
router.patch('/:coupleId/:sessionId/ready', authMiddleware, async (req, res) => {
  try {
    const session = await GameSession.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const player = session.players.get(req.role);
    if (player) {
      player.ready = !player.ready;
      session.players.set(req.role, player);
      await session.save();
    }

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-updated', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start game
router.patch('/:coupleId/:sessionId/start', authMiddleware, async (req, res) => {
  try {
    const { meta } = req.body;
    
    const session = await GameSession.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    session.state = 'started';
    session.meta = meta || {};
    session.startedAt = new Date();
    await session.save();

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-started', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update meta
router.patch('/:coupleId/:sessionId/meta', authMiddleware, async (req, res) => {
  try {
    const session = await GameSession.findByIdAndUpdate(
      req.params.sessionId,
      { $set: { meta: req.body } },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-updated', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update players
router.patch('/:coupleId/:sessionId/players', authMiddleware, async (req, res) => {
  try {
    const session = await GameSession.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    session.players = new Map(Object.entries(req.body));
    await session.save();

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-updated', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Finish game
router.patch('/:coupleId/:sessionId/finish', authMiddleware, async (req, res) => {
  try {
    const { results, metaSummary } = req.body;

    const session = await GameSession.findById(req.params.sessionId);
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    session.state = 'finished';
    session.results = results;
    await session.save();

    // Save game result
    await GameResult.create({
      coupleId: req.params.coupleId,
      type: session.type,
      players: session.players,
      scores: results.scores,
      winner: results.winner,
      metaSummary: metaSummary || {}
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-finished', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update chat
router.patch('/:coupleId/:sessionId/chat', authMiddleware, async (req, res) => {
  try {
    const { chat } = req.body;

    const session = await GameSession.findByIdAndUpdate(
      req.params.sessionId,
      { $set: { chat } },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-chat-updated', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete session
router.delete('/:coupleId/:sessionId', authMiddleware, async (req, res) => {
  try {
    await GameSession.findByIdAndDelete(req.params.sessionId);

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('game-session-deleted', req.params.sessionId);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;