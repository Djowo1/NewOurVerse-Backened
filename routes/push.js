// routes/push.js
const express = require('express');
const router = express.Router();
const webpush = require('web-push');
const authMiddleware = require('../middleware/auth');
const PushSubscription = require('../models/PushSubscription');

// Configure web-push with VAPID keys
webpush.setVapidDetails(
  'mailto:itzdjowo@gmail.com',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// Get VAPID public key
router.get('/vapid-public-key', (req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

// Subscribe
router.post('/subscribe', authMiddleware, async (req, res) => {
  try {
    const { subscription, deviceType } = req.body;
    const coupleId = req.coupleId;
    const role = req.role; // <-- get role from auth middleware

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: 'Invalid subscription' });
    }

    // Check if subscription already exists
    let existing = await PushSubscription.findOne({ endpoint: subscription.endpoint });

    if (existing) {
      existing.coupleId = coupleId;
      existing.keys = subscription.keys;
      existing.deviceType = deviceType || 'unknown';
      existing.userAgent = req.headers['user-agent'];
      existing.isActive = true;
      existing.role = role; // <-- update role
      existing.lastUsed = new Date();
      await existing.save();

      return res.json({
        success: true,
        message: 'Subscription updated',
        subscriptionId: existing._id
      });
    }

    // Create new subscription
    const newSubscription = await PushSubscription.create({
      coupleId,
      endpoint: subscription.endpoint,
      keys: subscription.keys,
      deviceType: deviceType || 'unknown',
      userAgent: req.headers['user-agent'],
      isActive: true,
      role // <-- save role here
    });

    console.log(`✅ New push subscription created for couple ${coupleId} as ${role}`);

    res.json({
      success: true,
      message: 'Subscribed to push notifications',
      subscriptionId: newSubscription._id
    });
  } catch (err) {
    console.error('Subscribe error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Unsubscribe
router.post('/unsubscribe', authMiddleware, async (req, res) => {
  try {
    const { endpoint } = req.body;

    if (!endpoint) {
      return res.status(400).json({ error: 'Endpoint required' });
    }

    const subscription = await PushSubscription.findOne({ endpoint });
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    subscription.isActive = false;
    await subscription.save();

    res.json({ success: true, message: 'Unsubscribed successfully' });
  } catch (err) {
    console.error('Unsubscribe error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Test notification
router.post('/test', authMiddleware, async (req, res) => {
  try {
    const coupleId = req.coupleId;

    const subscriptions = await PushSubscription.find({
      isActive: true,
      coupleId
    });

    if (subscriptions.length === 0) {
      return res.json({
        success: false,
        message: 'No active subscriptions found'
      });
    }

    const payload = JSON.stringify({
      title: '🎉 Test Notification',
      body: 'If you see this, push notifications are working!',
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/dashboard',
      tag: 'test-notification'
    });

    let sent = 0;
    let failed = 0;

    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          payload
        );
        sent++;
        sub.lastUsed = new Date();
        await sub.save();
      } catch (err) {
        console.error('Failed subscription:', err);
        failed++;
        if (err.statusCode === 410 || err.statusCode === 404) {
          sub.isActive = false;
          await sub.save();
        }
      }
    }

    res.json({
      success: true,
      message: `Sent to ${sent}, failed: ${failed}`
    });

  } catch (err) {
    console.error('Test notification error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get subscriptions
router.get('/my-subscriptions', authMiddleware, async (req, res) => {
  try {
    const coupleId = req.coupleId;

    const subscriptions = await PushSubscription.find({
      isActive: true,
      coupleId
    }).select('-keys');

    res.json(subscriptions);
  } catch (err) {
    console.error('Get subscriptions error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
