const mongoose = require('mongoose');

const listeningRequestSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  from: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  to: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  message: String,
  status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
  sessionId: { type: String, default: null },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

listeningRequestSchema.index({ coupleId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('ListeningRequest', listeningRequestSchema);