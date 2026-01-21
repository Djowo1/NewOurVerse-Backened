const mongoose = require('mongoose');

const loveLetterSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  preview: String,
  body: { type: String, required: true },
  uploader: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  unlockAt: Date,
  replies: [{
    text: String,
    sender: { type: String, enum: ['boyfriend', 'girlfriend'] },
    timestamp: { type: Date, default: Date.now }
  }],
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

loveLetterSchema.index({ coupleId: 1, createdAt: -1 });

module.exports = mongoose.model('LoveLetter', loveLetterSchema);