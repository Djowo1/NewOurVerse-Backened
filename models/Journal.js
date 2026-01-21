const mongoose = require('mongoose');

const journalSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  mood: { type: String, enum: ['happy', 'grateful', 'excited', 'thoughtful', 'loving', 'sad'], default: 'happy' },
  body: { type: String, required: true },
  uploader: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  shared: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

journalSchema.index({ coupleId: 1, createdAt: -1 });
module.exports = mongoose.model('Journal', journalSchema);