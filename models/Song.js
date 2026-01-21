const mongoose = require('mongoose');

const songSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  playlistId: mongoose.Schema.Types.ObjectId,
  title: { type: String, required: true },
  artist: String,
  url: { type: String, required: true },
  coverUrl: String,
  duration: Number,
  uploader: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  shared: { type: Boolean, default: false },
  likedBy: [{ type: String, enum: ['boyfriend', 'girlfriend'] }],
  playCount: { type: Number, default: 0 },
  genre: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

songSchema.index({ coupleId: 1, playlistId: 1 });
songSchema.index({ coupleId: 1, createdAt: -1 });
module.exports = mongoose.model('Song', songSchema);