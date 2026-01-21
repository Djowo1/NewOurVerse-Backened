const mongoose = require('mongoose');

const presenceSchema = new mongoose.Schema({
  coupleId: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['boyfriend', 'girlfriend'],
    required: true
  },
  status: {
    type: String,
    enum: ['online', 'offline', 'away'],
    default: 'offline'
  },
  lastSeen: {
    type: Date,
    default: Date.now
  },
  socketId: {
    type: String,
    default: null
  },
  lastActivity: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Compound unique index
presenceSchema.index({ coupleId: 1, role: 1 }, { unique: true });
presenceSchema.index({ coupleId: 1 });
presenceSchema.index({ lastSeen: -1 });

module.exports = mongoose.model('Presence', presenceSchema);