const mongoose = require('mongoose');

const listeningSessionSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  participants: [{ type: String, enum: ['boyfriend', 'girlfriend'] }],
  currentTrack: {
    _id: String,
    title: String,
    artist: String,
    url: String,
    coverUrl: String,
    duration: Number
  },
  currentPosition: { type: Number, default: 0 },
  isPlaying: { type: Boolean, default: false },
  queue: [{ type: mongoose.Schema.Types.Mixed }],
  queueIndex: { type: Number, default: 0 },
  shuffle: { type: Boolean, default: false },
  repeat: { type: String, enum: ['off', 'one', 'all'], default: 'off' },
  lastUpdatedBy: { type: String, enum: ['boyfriend', 'girlfriend'] },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

listeningSessionSchema.index({ coupleId: 1, active: 1 });

module.exports = mongoose.model('ListeningSession', listeningSessionSchema);