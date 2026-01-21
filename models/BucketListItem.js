const mongoose = require('mongoose');

const bucketListItemSchema = new mongoose.Schema({
  coupleId: { 
    type: String, 
    required: true, 
    index: true 
  },
  text: { 
    type: String, 
    required: true 
  },
  done: { 
    type: Boolean, 
    default: false 
  },
  uploader: { 
    type: String, 
    enum: ['boyfriend', 'girlfriend'], 
    required: true 
  },
  _actionBy: {
    type: String,
    enum: ['boyfriend', 'girlfriend'],
    default: null
  }
}, { 
  timestamps: true 
});

bucketListItemSchema.index({ coupleId: 1, createdAt: -1 });

module.exports = mongoose.model('BucketListItem', bucketListItemSchema);