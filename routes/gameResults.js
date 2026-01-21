const express = require('express');
const GameResult = require('../models/GameResult');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Get all game results for a couple
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const results = await GameResult.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;