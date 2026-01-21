const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    coupleId: {
      type: String,
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
    },
    link: {
      type: String,
      default: '/dashboard',
    },
    type: {
      type: String,
      enum: ['info', 'alert', 'reminder', 'custom'],
      default: 'info',
    },
    recipientRole: {
      type: String,
      enum: ['boyfriend', 'girlfriend', 'both'],
      default: 'both',
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdAt: { 
      type: Date, 
      default: Date.now, 
      index: true, 
      expires: 2592000 // 30 days
    },
    seenBy: [
      {
        type: String,
        enum: ['boyfriend', 'girlfriend'],
      }
    ]
  },
  { timestamps: true } // auto adds createdAt & updatedAt
);

notificationSchema.index({ coupleId: 1, recipientRole: 1, read: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
