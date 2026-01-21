const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const BucketListItem = require('../models/BucketListItem');
const Notification = require('../models/Notification');
const { sendPushToPartner } = require('../utils/pushHelper');

// Get all items
router.get('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const items = await BucketListItem.find({ coupleId: req.params.coupleId })
      .sort({ createdAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// // Create item
// router.post('/:coupleId', authMiddleware, async (req, res) => {
//   try {
//     const { text } = req.body;
//     const { coupleId } = req.params;
//     const uploader = req.role;

//     const item = await BucketListItem.create({
//       coupleId,
//       text,
//       uploader,
//       done: false
//     });

//     const io = req.app.get('io');
    
//     // Emit socket event for real-time update
//     if (io) {
//       io.to(coupleId).emit('new-bucket-item', item);
//     }

//     // Create notification for partner
//     const partnerRole = uploader === 'boyfriend' ? 'girlfriend' : 'boyfriend';
//     const uploaderName = uploader === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';
    
//     const notification = await Notification.create({
//       coupleId,
//       recipientRole: partnerRole,
//       message: `✨ ${uploaderName} added a bucket list item: "${text}"`,
//       link: '/bucketlist',
//       type: 'bucket_list',
//       read: false
//     });

//     // Emit notification event
//     if (io) {
//       io.to(coupleId).emit('new-notification', notification);
//     }

//     // Send push notification
//     sendPushToPartner(coupleId, uploader, {
//       title: '✨ New bucket list item',
//       body: `${uploaderName} added: "${text}"`,
//       icon: '/icon.png',
//       badge: '/badge.png',
//       url: '/bucketlist',
//       tag: 'bucket-list'
//     });

//     res.status(201).json(item);
//   } catch (err) {
//     console.error('Error creating bucket list item:', err);
//     res.status(500).json({ error: err.message });
//   }
// });

// Create item — improved validation & logging
router.post('/:coupleId', authMiddleware, async (req, res) => {
  try {
    const { text } = req.body;
    const { coupleId } = req.params;
    const uploader = req.role;

    // Validation
    if (!text || typeof text !== 'string' || !text.trim()) {
      console.warn('BucketList CREATE validation failed - text empty', { body: req.body });
      return res.status(400).json({ error: 'Item text is required' });
    }

    if (!uploader) {
      console.warn('BucketList CREATE: missing uploader role on request', { headers: req.headers });
      // If authMiddleware didn't set a role, block it
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Create
    const item = await BucketListItem.create({
      coupleId,
      text: text.trim(),
      uploader,
      done: false
    });

    const io = req.app.get('io');
    if (io) io.to(coupleId).emit('new-bucket-item', item);

    // Notification safely created (wrap in try so push or notif failure doesn't break create)
    try {
      const partnerRole = uploader === 'boyfriend' ? 'girlfriend' : 'boyfriend';
      const uploaderName = uploader === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';
      const notification = await Notification.create({
        coupleId,
        recipientRole: partnerRole,
        message: `✨ ${uploaderName} added a bucket list item: "${text.trim()}"`,
        link: '/bucketlist',
        type: 'bucket_list',
        read: false
      });
      if (io) io.to(coupleId).emit('new-notification', notification);

      // send push in try/catch so it doesn't block response
      try {
        sendPushToPartner(coupleId, uploader, {
          title: '✨ New bucket list item',
          body: `${uploaderName} added: "${text.trim()}"`,
          icon: '/icon.png',
          badge: '/badge.png',
          url: '/bucketlist',
          tag: 'bucket-list'
        });
      } catch (pushErr) {
        console.warn('Push send failed (non fatal)', pushErr);
      }
    } catch (notifErr) {
      console.warn('Notification creation failed (non fatal)', notifErr);
    }

    return res.status(201).json(item);
  } catch (err) {
    console.error('Error creating bucket list item:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});



// // Update item (edit or toggle done)
// router.put('/:coupleId/:itemId', authMiddleware, async (req, res) => {
//   try {
//     const { coupleId, itemId } = req.params;
//     const updates = req.body;
//     const actionBy = req.role;

//     const oldItem = await BucketListItem.findById(itemId);
//     if (!oldItem) {
//       return res.status(404).json({ error: 'Item not found' });
//     }

//     const item = await BucketListItem.findByIdAndUpdate(
//       itemId,
//       { ...updates, _actionBy: actionBy },
//       { new: true }
//     );

//     const io = req.app.get('io');
    
//     // Emit socket event
//     if (io) {
//       io.to(coupleId).emit('bucket-item-updated', item);
//     }

//     // Create notification based on what changed
//     const partnerRole = actionBy === 'boyfriend' ? 'girlfriend' : 'boyfriend';
//     const actorName = actionBy === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';
//     let notificationMessage = '';

//     if (updates.done !== undefined && oldItem.done !== updates.done) {
//       // Status changed
//       if (updates.done) {
//         notificationMessage = `✅ ${actorName} marked "${item.text}" as done!`;
//       } else {
//         notificationMessage = `🔄 ${actorName} marked "${item.text}" as not done`;
//       }
//     } else if (updates.text && oldItem.text !== updates.text) {
//       // Text edited
//       notificationMessage = `✏️ ${actorName} edited: "${oldItem.text}" → "${updates.text}"`;
//     }

//     if (notificationMessage) {
//       const notification = await Notification.create({
//         coupleId,
//         recipientRole: partnerRole,
//         message: notificationMessage,
//         link: '/bucketlist',
//         type: 'bucket_list',
//         read: false
//       });

//       // Emit notification event
//       if (io) {
//         io.to(coupleId).emit('new-notification', notification);
//       }

//       // Send push notification
//       sendPushToPartner(coupleId, actionBy, {
//         title: '📝 Bucket list updated',
//         body: notificationMessage,
//         icon: '/icon.png',
//         badge: '/badge.png',
//         url: '/bucketlist',
//         tag: 'bucket-list'
//       });
//     }

//     res.json(item);
//   } catch (err) {
//     console.error('Error updating bucket list item:', err);
//     res.status(500).json({ error: err.message });
//   }
// });



// Update item — improved validation & logging
router.put('/:coupleId/:itemId', authMiddleware, async (req, res) => {
  try {
    const { coupleId, itemId } = req.params;
    const updates = req.body;
    const actionBy = req.role;

    if (!actionBy) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Verify updates shape (allow text and done only)
    const allowed = {};
    if (typeof updates.done !== 'undefined') allowed.done = !!updates.done;
    if (typeof updates.text === 'string') allowed.text = updates.text.trim();

    const oldItem = await BucketListItem.findById(itemId);
    if (!oldItem) return res.status(404).json({ error: 'Item not found' });

    const item = await BucketListItem.findByIdAndUpdate(
      itemId,
      { ...allowed, _actionBy: actionBy },
      { new: true, runValidators: true }
    );

    const io = req.app.get('io');
    if (io) io.to(coupleId).emit('bucket-item-updated', item);

    // Notification logic (same as before) but wrapped safe
    try {
      const partnerRole = actionBy === 'boyfriend' ? 'girlfriend' : 'boyfriend';
      const actorName = actionBy === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';
      let notificationMessage = '';

      if (typeof allowed.done !== 'undefined' && oldItem.done !== allowed.done) {
        notificationMessage = allowed.done
          ? `✅ ${actorName} marked "${item.text}" as done!`
          : `🔄 ${actorName} marked "${item.text}" as not done`;
      } else if (allowed.text && oldItem.text !== allowed.text) {
        notificationMessage = `✏️ ${actorName} edited: "${oldItem.text}" → "${allowed.text}"`;
      }

      if (notificationMessage) {
        const notification = await Notification.create({
          coupleId,
          recipientRole: partnerRole,
          message: notificationMessage,
          link: '/bucketlist',
          type: 'bucket_list',
          read: false
        });

        if (io) io.to(coupleId).emit('new-notification', notification);

        try {
          sendPushToPartner(coupleId, actionBy, {
            title: '📝 Bucket list updated',
            body: notificationMessage,
            icon: '/icon.png',
            badge: '/badge.png',
            url: '/bucketlist',
            tag: 'bucket-list'
          });
        } catch (pushErr) {
          console.warn('Push send failed (non fatal)', pushErr);
        }
      }
    } catch (notifErr) {
      console.warn('Notification creation failed (non fatal)', notifErr);
    }

    return res.json(item);
  } catch (err) {
    console.error('Error updating bucket list item:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});





// // Delete item
// router.delete('/:coupleId/:itemId', authMiddleware, async (req, res) => {
//   try {
//     const { coupleId, itemId } = req.params;
//     const deletedBy = req.role;

//     const item = await BucketListItem.findById(itemId);
//     if (!item) {
//       return res.status(404).json({ error: 'Item not found' });
//     }

//     const itemText = item.text;
//     await BucketListItem.findByIdAndDelete(itemId);

//     const io = req.app.get('io');
    
//     // Emit socket event
//     if (io) {
//       io.to(coupleId).emit('bucket-item-deleted', {
//         itemId,
//         deletedBy,
//         itemText
//       });
//     }

//     // Create notification
//     const partnerRole = deletedBy === 'boyfriend' ? 'girlfriend' : 'boyfriend';
//     const actorName = deletedBy === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';
    
//     const notification = await Notification.create({
//       coupleId,
//       recipientRole: partnerRole,
//       message: `🗑️ ${actorName} deleted: "${itemText}"`,
//       link: '/bucketlist',
//       type: 'bucket_list',
//       read: false
//     });

//     // Emit notification event
//     if (io) {
//       io.to(coupleId).emit('new-notification', notification);
//     }

//     // Send push notification
//     sendPushToPartner(coupleId, deletedBy, {
//       title: '🗑️ Bucket list item deleted',
//       body: `${actorName} deleted: "${itemText}"`,
//       icon: '/icon.png',
//       badge: '/badge.png',
//       url: '/bucketlist',
//       tag: 'bucket-list'
//     });

//     res.json({ success: true });
//   } catch (err) {
//     console.error('Error deleting bucket list item:', err);
//     res.status(500).json({ error: err.message });
//   }
// });



// Delete item — improved logging (wrap notification/push safely)
router.delete('/:coupleId/:itemId', authMiddleware, async (req, res) => {
  try {
    const { coupleId, itemId } = req.params;
    const deletedBy = req.role;

    if (!deletedBy) return res.status(401).json({ error: 'Unauthorized' });

    const item = await BucketListItem.findById(itemId);
    if (!item) return res.status(404).json({ error: 'Item not found' });

    const itemText = item.text;
    await BucketListItem.findByIdAndDelete(itemId);

    const io = req.app.get('io');
    if (io) io.to(coupleId).emit('bucket-item-deleted', { itemId, deletedBy, itemText });

    try {
      const partnerRole = deletedBy === 'boyfriend' ? 'girlfriend' : 'boyfriend';
      const actorName = deletedBy === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';

      const notification = await Notification.create({
        coupleId,
        recipientRole: partnerRole,
        message: `🗑️ ${actorName} deleted: "${itemText}"`,
        link: '/bucketlist',
        type: 'bucket_list',
        read: false
      });

      if (io) io.to(coupleId).emit('new-notification', notification);

      try {
        sendPushToPartner(coupleId, deletedBy, {
          title: '🗑️ Bucket list item deleted',
          body: `${actorName} deleted: "${itemText}"`,
          icon: '/icon.png',
          badge: '/badge.png',
          url: '/bucketlist',
          tag: 'bucket-list'
        });
      } catch (pushErr) {
        console.warn('Push send failed (non fatal)', pushErr);
      }
    } catch (notifErr) {
      console.warn('Notification creation failed (non fatal)', notifErr);
    }

    return res.json({ success: true });
  } catch (err) {
    console.error('Error deleting bucket list item:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});



// Remind partner
router.post('/:coupleId/:itemId/remind', authMiddleware, async (req, res) => {
  try {
    const { coupleId, itemId } = req.params;
    const remindedBy = req.role;

    const item = await BucketListItem.findById(itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    const io = req.app.get('io');
    
    // Emit socket event
    if (io) {
      io.to(coupleId).emit('bucket-item-reminder', {
        itemText: item.text,
        remindedBy
      });
    }

    // Create notification
    const partnerRole = remindedBy === 'boyfriend' ? 'girlfriend' : 'boyfriend';
    const actorName = remindedBy === 'boyfriend' ? 'Your boyfriend' : 'Your girlfriend';
    
    const notification = await Notification.create({
      coupleId,
      recipientRole: partnerRole,
      message: `🔔 ${actorName} reminded you about: "${item.text}"`,
      link: '/bucketlist',
      type: 'reminder',
      read: false
    });

    // Emit notification event
    if (io) {
      io.to(coupleId).emit('new-notification', notification);
    }

    // Send push notification
    sendPushToPartner(coupleId, remindedBy, {
      title: '🔔 Bucket list reminder',
      body: `${actorName} reminded you about: "${item.text}"`,
      icon: '/icon.png',
      badge: '/badge.png',
      url: '/bucketlist',
      tag: 'reminder',
      requireInteraction: true,
      vibrate: [200, 100, 200, 100, 200]
    });

    res.json({ success: true });
  } catch (err) {
    console.error('Error sending reminder:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;