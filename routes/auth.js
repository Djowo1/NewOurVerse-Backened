const express = require('express');
const jwt = require('jsonwebtoken');
const Couple = require('../models/Couple');
const router = express.Router();

// Login with secret key
router.post('/login', async (req, res) => {
  try {
    const { secretKey, role } = req.body;
    
    if (!secretKey || !role) {
      return res.status(400).json({ error: 'Secret key and role required' });
    }
    
    const couple = await Couple.findOne({ coupleId: secretKey });
    if (!couple) {
      return res.status(404).json({ error: 'Invalid secret key' });
    }
    
    const member = couple.members.find(m => m.role === role);
    if (!member) {
      return res.status(400).json({ error: 'Role not found in this couple' });
    }
    
    const token = jwt.sign(
      { coupleId: secretKey, role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({ 
      token, 
      coupleId: secretKey, 
      role,
      coupleName: couple.coupleName
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create couple
router.post('/create-couple', async (req, res) => {
  try {
    const { coupleName, email, role, secretKey } = req.body;
    
    const key = secretKey || require('crypto').randomBytes(8).toString('hex').toUpperCase();
    
    const existing = await Couple.findOne({ coupleId: key });
    if (existing) {
      return res.status(400).json({ error: 'Secret key already exists' });
    }
    
    const couple = new Couple({
      coupleId: key,
      secretKey: key,
      coupleName,
      createdBy: email,
      members: [{ email, role }],
      [role === 'boyfriend' ? 'boyfriendEmail' : 'girlfriendEmail']: email
    });
    
    await couple.save();
    
    const token = jwt.sign(
      { coupleId: key, role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.status(201).json({ 
      token, 
      coupleId: key, 
      role,
      secretKey: key
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Join couple
router.post('/join-couple', async (req, res) => {
  try {
    const { secretKey, email, role } = req.body;
    
    const couple = await Couple.findOne({ coupleId: secretKey });
    if (!couple) {
      return res.status(404).json({ error: 'Couple not found' });
    }
    
    const roleExists = couple.members.some(m => m.role === role);
    if (roleExists) {
      return res.status(400).json({ error: `${role} role already taken` });
    }
    
    couple.members.push({ email, role });
    if (role === 'boyfriend') {
      couple.boyfriendEmail = email;
    } else {
      couple.girlfriendEmail = email;
    }
    
    await couple.save();
    
    const token = jwt.sign(
      { coupleId: secretKey, role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({ 
      token, 
      coupleId: secretKey, 
      role,
      coupleName: couple.coupleName
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;