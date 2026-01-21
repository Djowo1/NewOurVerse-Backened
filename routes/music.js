const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Playlist = require('../models/Playlist');
const Song = require('../models/Song');
const ListeningRequest = require('../models/ListeningRequest');
const ListeningSession = require('../models/ListeningSession');
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');


// ============== PLAYLISTS ==============

// Get all playlists
router.get('/:coupleId/playlists', authMiddleware, async (req, res) => {
  try {
    const playlists = await Playlist.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(playlists);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create playlist
router.post('/:coupleId/playlists', authMiddleware, async (req, res) => {
  try {
    const { title } = req.body;

    const playlist = await Playlist.create({
      coupleId: req.params.coupleId,
      title,
      uploader: req.role,
      songCount: 0
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('playlist-created', playlist);

    res.status(201).json(playlist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update playlist
router.patch('/:coupleId/playlists/:playlistId', authMiddleware, async (req, res) => {
  try {
    const playlist = await Playlist.findByIdAndUpdate(
      req.params.playlistId,
      req.body,
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('playlist-updated', playlist);

    res.json(playlist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete playlist
router.delete('/:coupleId/playlists/:playlistId', authMiddleware, async (req, res) => {
  try {
    await Playlist.findByIdAndDelete(req.params.playlistId);

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('playlist-deleted', req.params.playlistId);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============== SONGS ==============

// Get all songs
router.get('/:coupleId/songs', authMiddleware, async (req, res) => {
  try {
    const songs = await Song.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(songs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create song
router.post('/:coupleId/songs', authMiddleware, async (req, res) => {
  try {
    const { title, artist, url, coverUrl, duration, shared, playlistId, genre } = req.body;

    const song = await Song.create({
      coupleId: req.params.coupleId,
      playlistId: playlistId || null,
      title,
      artist: artist || '',
      url,
      coverUrl,
      duration: duration || 0,
      genre: genre || '',
      shared: shared || false,
      uploader: req.role,
      likeCount: 0,
      likedBy: [],
      playCount: 0
    });

    // Update playlist song count
    if (playlistId) {
      await Playlist.findByIdAndUpdate(playlistId, { $inc: { songCount: 1 } });
    }

    const io = req.io || req.app.get('io');
    
    // Emit song-created event with GLOBAL flag for toast
    io.to(req.params.coupleId).emit('song-created', { 
      ...song.toObject(), 
      _isGlobalToast: true 
    });

    // Notification
    const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';
    await Notification.create({
      coupleId: req.params.coupleId,
      recipientRole: partnerRole,
      message: `🎵 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} uploaded "${title}"`,
      link: '/music',
      type: 'info'
    });

    const notif = await Notification.findOne({ coupleId: req.params.coupleId }).sort({ createdAt: -1 });
    if (notif) io.to(req.params.coupleId).emit('new-notification', notif);

 sendPushToPartner(req.params.coupleId, req.role, {
      title: '🎵 New Song Uploaded',
      body: `Your Partner uploaded "${title}" by ${artist || 'Unknown Artist'}`,
      icon:'/icon.png',
      badge: '/badge.png',
      url: '/music',
      tag: 'song-upload',
      requireInteraction: false,
      vibrate: [200, 100, 200]
    });


    res.status(201).json(song);
  } catch (err) {
    console.error('Error creating song:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update song
router.patch('/:coupleId/songs/:songId', authMiddleware, async (req, res) => {
  try {
    const song = await Song.findByIdAndUpdate(
      req.params.songId,
      req.body,
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('song-updated', song);

    res.json(song);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle like
router.patch('/:coupleId/songs/:songId/like', authMiddleware, async (req, res) => {
  try {
    const song = await Song.findById(req.params.songId);
    
    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }

    const liked = song.likedBy.includes(req.role);
    
    if (liked) {
      song.likedBy = song.likedBy.filter(r => r !== req.role);
      song.likeCount = Math.max(0, song.likeCount - 1);
    } else {
      song.likedBy.push(req.role);
      song.likeCount += 1;
    }

    await song.save();

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('song-liked', song);

    res.json(song);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Record play
router.patch('/:coupleId/songs/:songId/play', authMiddleware, async (req, res) => {
  try {
    const song = await Song.findByIdAndUpdate(
      req.params.songId,
      { $inc: { playCount: 1 } },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('song-played', song);

    res.json(song);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete song
router.delete('/:coupleId/songs/:songId', authMiddleware, async (req, res) => {
  try {
    const song = await Song.findById(req.params.songId);
    
    if (!song) {
      return res.status(404).json({ error: 'Song not found' });
    }

    // Update playlist song count
    if (song.playlistId) {
      await Playlist.findByIdAndUpdate(song.playlistId, { $inc: { songCount: -1 } });
    }

    await Song.findByIdAndDelete(req.params.songId);

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('song-deleted', req.params.songId);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============== LISTENING REQUESTS ==============

// Get all listening requests
router.get('/:coupleId/listening-requests', authMiddleware, async (req, res) => {
  try {
    const requests = await ListeningRequest.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create listening request
router.post('/:coupleId/listening-requests', authMiddleware, async (req, res) => {
  try {
    const { message } = req.body;
    
    const partnerRole = req.role === 'boyfriend' ? 'girlfriend' : 'boyfriend';

    const request = await ListeningRequest.create({
      coupleId: req.params.coupleId,
      from: req.role,
      to: partnerRole,
      message: message || "Let's listen together! 🎵",
      status: 'pending',
      sessionId: null
    });

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('listening-request-created', request);

    // Notification
    await Notification.create({
      coupleId: req.params.coupleId,
      recipientRole: partnerRole,
      message: `🎧 ${req.role === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend'} wants to listen together!`,
      link: '/music',
      type: 'info'
    });

    const notif = await Notification.findOne({ coupleId: req.params.coupleId }).sort({ createdAt: -1 });
    if (notif) io.to(req.params.coupleId).emit('new-notification', notif);

    res.status(201).json(request);
  } catch (err) {
    console.error('Error creating listening request:', err);
    res.status(500).json({ error: err.message });
  }
});

// Accept listening request
router.patch('/:coupleId/listening-requests/:requestId/accept', authMiddleware, async (req, res) => {
  try {
    const request = await ListeningRequest.findById(req.params.requestId);
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    if (request.to !== req.role) {
      return res.status(403).json({ error: 'Only recipient can accept' });
    }

    // Create listening session
    const session = await ListeningSession.create({
      coupleId: req.params.coupleId,
      participants: [request.from, request.to],
      currentTrack: null,
      currentPosition: 0,
      isPlaying: false,
      queue: [],
      queueIndex: 0,
      shuffle: false,
      repeat: 'off',
      lastUpdatedBy: req.role,
      active: true
    });

    // Update request
    request.status = 'accepted';
    request.sessionId = session._id.toString();
    await request.save();

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('listening-request-accepted', { request, session });

    res.json({ request, session });
  } catch (err) {
    console.error('Error accepting request:', err);
    res.status(500).json({ error: err.message });
  }
});

// Decline listening request
router.patch('/:coupleId/listening-requests/:requestId/decline', authMiddleware, async (req, res) => {
  try {
    const request = await ListeningRequest.findById(req.params.requestId);
    
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    if (request.to !== req.role) {
      return res.status(403).json({ error: 'Only recipient can decline' });
    }

    request.status = 'declined';
    await request.save();

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('listening-request-declined', request);

    res.json(request);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============== LISTENING SESSIONS ==============

// Get all sessions
router.get('/:coupleId/sessions', authMiddleware, async (req, res) => {
  try {
    const sessions = await ListeningSession.find({ 
      coupleId: req.params.coupleId,
      active: true 
    }).sort({ createdAt: -1 });
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single session
router.get('/:coupleId/sessions/:sessionId', authMiddleware, async (req, res) => {
  try {
    const session = await ListeningSession.findById(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update session state (for syncing playback)
router.patch('/:coupleId/sessions/:sessionId/state', authMiddleware, async (req, res) => {
  try {
    const updates = {
      ...req.body,
      lastUpdatedBy: req.role
    };

    const session = await ListeningSession.findByIdAndUpdate(
      req.params.sessionId,
      { $set: updates },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('session-state-changed', session);

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// End session
router.patch('/:coupleId/sessions/:sessionId/end', authMiddleware, async (req, res) => {
  try {
    const session = await ListeningSession.findByIdAndUpdate(
      req.params.sessionId,
      { $set: { active: false } },
      { new: true }
    );

    const io = req.io || req.app.get('io');
    
    // Emit session-ended event with notification flag
    io.to(req.params.coupleId).emit('session-ended', {
      ...session.toObject(),
      _leftBy: req.role,
      _isGlobalToast: true
    });

    res.json(session);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;