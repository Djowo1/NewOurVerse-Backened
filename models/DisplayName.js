const mongoose = require('mongoose');

const displayNameSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, unique: true },
  boyfriendName: { type: String, default: 'Mi Amor 😘' },
  girlfriendName: { type: String, default: 'Mi Luna ❤️' }
}, { timestamps: true });

module.exports = mongoose.model('DisplayName', displayNameSchema);
