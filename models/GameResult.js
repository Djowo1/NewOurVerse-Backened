const mongoose = require('mongoose');

const gameResultSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  type: { type: String, enum: ['tictactoe', 'trivia', 'memory'], required: true },
  players: {
    type: Map,
    of: {
      score: Number,
      ready: Boolean
    }
  },
  scores: { type: Map, of: Number },
  winner: String,
  metaSummary: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

gameResultSchema.index({ coupleId: 1, createdAt: -1 });

module.exports = mongoose.model('GameResult', gameResultSchema);