const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  text: { type: String, required: true },
  sender: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  read: { type: Boolean, default: false },
  delivered: { type: Boolean, default: false },
  replyTo: String,
  reactions: { type: Object, default: {} }, // { boyfriend: '❤️', girlfriend: '👍' }
  edited: { type: Boolean, default: false },
  editedAt: Date,
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

messageSchema.index({ coupleId: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);