const mongoose = require('mongoose');

const playlistSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  uploader: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  songCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

playlistSchema.index({ coupleId: 1, createdAt: -1 });

module.exports = mongoose.model('Playlist', playlistSchema);