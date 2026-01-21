const mongoose = require('mongoose');

const gameSessionSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  type: { type: String, enum: ['tictactoe', 'trivia', 'memory'], required: true },
  state: { type: String, enum: ['waiting', 'started', 'finished'], default: 'waiting' },
  players: {
    type: Map,
    of: {
      ready: { type: Boolean, default: false },
      score: { type: Number, default: 0 },
      joinedAt: { type: Date, default: Date.now }
    }
  },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  chat: [{
    from: String,
    text: String,
    emoji: String,
    time: { type: Number, default: Date.now }
  }],
  results: {
    winner: String,
    scores: { type: Map, of: Number },
    finishedAt: Date
  },
  startedAt: Date,
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

gameSessionSchema.index({ coupleId: 1, createdAt: -1 });
gameSessionSchema.index({ coupleId: 1, state: 1 });

module.exports = mongoose.model('GameSession', gameSessionSchema);