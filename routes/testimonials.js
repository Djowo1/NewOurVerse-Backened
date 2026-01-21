const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Testimonial = require('../models/Testimonial');

// ============ GET ALL TESTIMONIALS (NO AUTH REQUIRED) ============
// GET /api/testimonials
router.get('/', async (req, res) => {
  try {
    const testimonials = await Testimonial.find()
      .sort({ createdAt: -1 })
      .limit(50);
    
    console.log(`📝 Fetched ${testimonials.length} testimonials`);
    res.json(testimonials);
  } catch (err) {
    console.error('❌ Failed to get testimonials:', err);
    res.status(500).json({ error: 'Failed to get testimonials' });
  }
});

// ============ CREATE TESTIMONIAL (NO AUTH REQUIRED) ============
// POST /api/testimonials
router.post('/', async (req, res) => {
  try {
    const { name, comment, rating, coupleId, role } = req.body;

    console.log('📥 Received testimonial submission:', { name, comment, rating, coupleId, role });

    // Validation
    if (!name || !comment || !rating) {
      console.error('❌ Missing required fields');
      return res.status(400).json({ error: 'Name, comment, and rating are required' });
    }

    if (rating < 1 || rating > 5) {
      console.error('❌ Invalid rating');
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    const testimonial = new Testimonial({
      name: name.trim(),
      comment: comment.trim(),
      rating: parseInt(rating),
      coupleId: coupleId || 'guest',
      role: role || 'guest',
      createdAt: new Date()
    });

    await testimonial.save();
    console.log('✅ Testimonial saved:', testimonial._id);

    // Emit to all connected clients
    const io = req.app.get('io');
    if (io) {
      io.emit('new-testimonial', testimonial);
      console.log('📡 Broadcasted new testimonial to all clients');
    }

    res.status(201).json(testimonial);
  } catch (err) {
    console.error('❌ Failed to save testimonial:', err);
    res.status(500).json({ error: 'Failed to save testimonial', details: err.message });
  }
});

// ============ GET TESTIMONIALS BY COUPLE ============
// GET /api/testimonials/couple/:coupleId
router.get('/couple/:coupleId', async (req, res) => {
  try {
    const testimonials = await Testimonial.find({
      coupleId: req.params.coupleId
    }).sort({ createdAt: -1 });
    
    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ UPDATE TESTIMONIAL (AUTH REQUIRED) ============
// PATCH /api/testimonials/:id
router.patch('/:id', authMiddleware, async (req, res) => {
  try {
    const { name, comment, rating, approved } = req.body;
    
    const updates = {};
    if (name) updates.name = name.trim();
    if (comment) updates.comment = comment.trim();
    if (rating) updates.rating = rating;
    if (typeof approved === 'boolean') updates.approved = approved;

    const testimonial = await Testimonial.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!testimonial) {
      return res.status(404).json({ error: 'Testimonial not found' });
    }

    // Broadcast update
    const io = req.app.get('io');
    if (io) {
      io.emit('testimonial-updated', testimonial);
    }

    res.json(testimonial);
  } catch (err) {
    console.error('Error updating testimonial:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============ DELETE TESTIMONIAL (AUTH REQUIRED) ============
// DELETE /api/testimonials/:id
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const testimonial = await Testimonial.findByIdAndDelete(req.params.id);

    if (!testimonial) {
      return res.status(404).json({ error: 'Testimonial not found' });
    }

    // Broadcast deletion
    const io = req.app.get('io');
    if (io) {
      io.emit('testimonial-deleted', req.params.id);
      console.log('🗑️ Testimonial deleted:', req.params.id);
    }

    res.json({ success: true, message: 'Testimonial deleted' });
  } catch (err) {
    console.error('Error deleting testimonial:', err);
    res.status(500).json({ error: err.message });
  }
});

// ============ GET STATS ============
// GET /api/testimonials/stats/all
router.get('/stats/all', async (req, res) => {
  try {
    const total = await Testimonial.countDocuments();
    const avgRating = await Testimonial.aggregate([
      { $group: { _id: null, avgRating: { $avg: '$rating' } } }
    ]);

    res.json({
      total,
      averageRating: avgRating[0]?.avgRating || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;