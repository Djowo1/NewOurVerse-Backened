const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Couple = require('../models/Couple');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

// Configure storage for profile pictures
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/profiles';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${req.params.coupleId}-${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage });

// Get couple settings specifically
router.get('/:coupleId/settings', authMiddleware, async (req, res) => {
  try {
    const couple = await Couple.findOne({ coupleId: req.params.coupleId });
    if (!couple) {
      return res.status(404).json({ error: 'Couple not found' });
    }
    res.json({
      coupleName: couple.coupleName,
      boyfriendName: couple.settings?.boyfriendName,
      girlfriendName: couple.settings?.girlfriendName
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update couple settings and name
router.patch('/:coupleId/settings', authMiddleware, async (req, res) => {
  try {
    const { coupleName, boyfriendName, girlfriendName } = req.body;
    const update = {};
    
    if (coupleName) update.coupleName = coupleName;
    if (boyfriendName) update['settings.boyfriendName'] = boyfriendName;
    if (girlfriendName) update['settings.girlfriendName'] = girlfriendName;

    const couple = await Couple.findOneAndUpdate(
      { coupleId: req.params.coupleId },
      { $set: update },
      { new: true }
    );
    
    if (!couple) return res.status(404).json({ error: 'Couple not found' });
    res.json(couple);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update online status
router.patch('/:coupleId/presence', authMiddleware, async (req, res) => {
  try {
    const key = req.role === 'boyfriend' ? 'boyfriendOnline' : 'girlfriendOnline';
    const lastSeenKey = req.role === 'boyfriend' ? 'boyfriendLastSeen' : 'girlfriendLastSeen';
    
    const update = {
      [key]: req.body.online,
      [lastSeenKey]: new Date()
    };
    
    const couple = await Couple.findOneAndUpdate(
      { coupleId: req.params.coupleId },
      update,
      { new: true }
    );
    
    res.json(couple);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload Key Backup
router.post('/:coupleId/key-backup', authMiddleware, async (req, res) => {
  try {
    const { iv, ciphertext } = req.body;
    // Determine which field to update based on the user's role
    const fieldToUpdate = req.role === 'boyfriend' ? 'boyfriendKeyBackup' : 'girlfriendKeyBackup';

    await Couple.findOneAndUpdate(
      { coupleId: req.params.coupleId },
      { 
        $set: { 
          [fieldToUpdate]: { iv, ciphertext, createdAt: new Date() } 
        } 
      }
    );
    res.json({ message: "Backup uploaded successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get Key Backup Status
router.get('/:coupleId/key-backup', authMiddleware, async (req, res) => {
  try {
    const couple = await Couple.findOne({ coupleId: req.params.coupleId });
    if (!couple) return res.status(404).json({ error: 'Couple not found' });

    const fieldToCheck = req.role === 'boyfriend' ? 'boyfriendKeyBackup' : 'girlfriendKeyBackup';
    const backup = couple[fieldToCheck];

    if (req.query.restore === 'true') {
      if (!backup || !backup.ciphertext) return res.status(404).json({ error: "No backup found" });
      return res.json(backup);
    }

    res.json({ hasBackup: !!(backup && backup.ciphertext) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update Profile Picture
router.post('/:coupleId/profile-pic', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    
    // In a real app, you might save this URL to the Couple model settings
    const imageUrl = `/uploads/profiles/${req.file.filename}`;
    res.json({ message: "Profile picture updated", imageUrl });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get couple data (Moved to bottom to prevent swallowing sub-routes)
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const couple = await Couple.findOne({ coupleId: req.params.coupleId });
    if (!couple) {
      return res.status(404).json({ error: 'Couple not found' });
    }
    res.json(couple);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update Profile Picture
router.post('/:coupleId/profile-pic', authMiddleware, async (req, res) => {
  try {
    // Note: You will need 'multer' or similar middleware to handle the actual file upload
    res.json({ message: "Profile picture received", imageUrl: null });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;