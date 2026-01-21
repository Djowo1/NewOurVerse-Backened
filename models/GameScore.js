const mongoose = require('mongoose');

const gameScoreSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  gameType: { type: String, required: true },
  boyfriendScore: { type: Number, default: 0 },
  girlfriendScore: { type: Number, default: 0 },
  completedBy: String,
  state: { type: String, enum: ['waiting', 'started', 'finished'], default: 'waiting' },
  results: { winner: String },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

gameScoreSchema.index({ coupleId: 1, createdAt: -1 });

module.exports = mongoose.model('GameScore', gameScoreSchema);