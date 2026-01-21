const express = require('express');
const router = express.Router();
const DisplayName = require('../models/DisplayName');
const authMiddleware = require('../middleware/auth');

router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    let displayNames = await DisplayName.findOne({ coupleId: req.params.coupleId });
    
    if (!displayNames) {
      displayNames = await DisplayName.create({ 
        coupleId: req.params.coupleId 
      });
    }
    
    res.json(displayNames);
  } catch (err) {
    console.error('Error fetching display names:', err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { name } = req.body;
    const field = req.role === 'boyfriend' ? 'boyfriendName' : 'girlfriendName';
    
    const displayNames = await DisplayName.findOneAndUpdate(
      { coupleId: req.params.coupleId },
      { [field]: name },
      { new: true, upsert: true }
    );
    
    const io = req.io || req.app.get('io');
    io.to(req.params.coupleId).emit('display-name-updated', displayNames);
    
    res.json(displayNames);
  } catch (err) {
    console.error('Error updating display name:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;