
const mongoose = require('mongoose');

const PushSubscriptionSchema = new mongoose.Schema({
  coupleId: { type: String, required: true },
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: String,
    auth: String
  },
  deviceType: { type: String, default: 'unknown' },
  userAgent: String,
  isActive: { type: Boolean, default: true },
  lastUsed: Date,
  role: { type: String, enum: ['boyfriend', 'girlfriend'], required: true }
}, { timestamps: true });

module.exports = mongoose.model('PushSubscription', PushSubscriptionSchema);
