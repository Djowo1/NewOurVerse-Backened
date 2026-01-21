const mongoose = require('mongoose');

const specialDateSchema = new mongoose.Schema({
  coupleId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  eventAt: { type: Date, required: true, index: true },
  location: String,
  notes: String,
  uploader: { type: String, enum: ['boyfriend', 'girlfriend'], required: true },
  createdAt: { type: Date, default: Date.now, index: true }
}, { timestamps: true });

specialDateSchema.index({ coupleId: 1, eventAt: 1 });
module.exports = mongoose.model('SpecialDate', specialDateSchema);