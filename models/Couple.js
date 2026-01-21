const mongoose = require('mongoose');

const coupleSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, unique: true },
  secretKey: { type: String, required: true },
  boyfriendEmail: String,
  girlfriendEmail: String,
  coupleName: String,
  createdBy: String,
  createdByUID: String,
  members: [{
    email: String,
    role: { type: String, enum: ['boyfriend', 'girlfriend'] },
    uid: String
  }],
  settings: {
    boyfriendName: { type: String, default: 'Mi Amor 😘' },
    girlfriendName: { type: String, default: 'Mi Luna ❤️' }
  },
  boyfriendOnline: { type: Boolean, default: false },
  girlfriendOnline: { type: Boolean, default: false },
  boyfriendLastSeen: Date,
  girlfriendLastSeen: Date,
  boyfriendKeyBackup: {
    iv: String,
    ciphertext: String,
    createdAt: Date
  },
  girlfriendKeyBackup: {
    iv: String,
    ciphertext: String,
    createdAt: Date
  },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Couple', coupleSchema);