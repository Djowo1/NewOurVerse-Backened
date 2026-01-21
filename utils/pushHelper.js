// utils/pushHelper.js
const webpush = require('web-push');
const PushSubscription = require('../models/PushSubscription');

// Configure VAPID
webpush.setVapidDetails(
  'mailto:itzdjowo@gmail.com',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

/**
 * Helper to send a push notification to multiple subscriptions
 * @param {Array} subscriptions - Array of PushSubscription documents
 * @param {Object} payload - Notification payload
 */
async function sendNotifications(subscriptions, payload) {
  if (!subscriptions || subscriptions.length === 0) return { sent: 0, failed: 0 };

  const notificationPayload = JSON.stringify({
    title: payload.title || 'New Update',
    body: payload.body || '',
    icon: payload.icon || '/icon.png',
    badge: payload.badge || '/badge.png',
    url: payload.url || '/dashboard',
    tag: payload.tag || `notification-${Date.now()}`,
    data: payload.data || {},
    requireInteraction: payload.requireInteraction || false,
    silent: payload.silent || false,
    vibrate: payload.vibrate || [200, 100, 200]
  });

  let sent = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        notificationPayload
      );
      sent++;
      sub.lastUsed = new Date();
      await sub.save();
    } catch (err) {
      console.error('❌ Failed to send push:', err.message);
      failed++;
      if (err.statusCode === 410 || err.statusCode === 404) {
        sub.isActive = false;
        await sub.save();
      }
    }
  }

  return { sent, failed };
}

/**
 * Send push to all devices of a couple except the sender
 * @param {String} coupleId - Couple ID
 * @param {String} senderRole - 'boyfriend' or 'girlfriend'
 * @param {Object} payload - Notification payload
 */
async function sendPushToPartner(coupleId, senderRole, payload) {
  if (!coupleId || !senderRole) {
    console.error('sendPushToPartner: coupleId and senderRole are required');
    return { sent: 0, failed: 0 };
  }

  try {
    // Find subscriptions for the couple but exclude senderRole
    const subscriptions = await PushSubscription.find({
      coupleId,
      role: { $ne: senderRole },
      isActive: true
    });

    if (subscriptions.length === 0) {
      console.log(`No active subscriptions for partner in couple ${coupleId}`);
      return { sent: 0, failed: 0 };
    }

    return await sendNotifications(subscriptions, payload);
  } catch (err) {
    console.error('sendPushToPartner error:', err);
    return { sent: 0, failed: 0 };
  }
}

/**
 * Send push to a specific user (if you store userId)
 * @param {String} userId
 * @param {Object} payload
 */
async function sendPushToUser(userId, payload) {
  if (!userId) {
    console.error('sendPushToUser: userId is required');
    return { sent: 0, failed: 0 };
  }

  try {
    const subscriptions = await PushSubscription.find({ userId, isActive: true });
    return await sendNotifications(subscriptions, payload);
  } catch (err) {
    console.error('sendPushToUser error:', err);
    return { sent: 0, failed: 0 };
  }
}

/**
 * Send push to all devices of a couple (optional)
 * @param {String} coupleId
 * @param {Object} payload
 */
async function sendPushToCouple(coupleId, payload) {
  if (!coupleId) {
    console.error('sendPushToCouple: coupleId is required');
    return { sent: 0, failed: 0 };
  }

  try {
    const subscriptions = await PushSubscription.find({
      coupleId,
      isActive: true
    });

    return await sendNotifications(subscriptions, payload);
  } catch (err) {
    console.error('sendPushToCouple error:', err);
    return { sent: 0, failed: 0 };
  }
}

module.exports = {
  sendPushToUser,
  sendPushToPartner,
  sendPushToCouple
};
