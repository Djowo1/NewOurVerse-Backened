// const mongoose = require('mongoose');

// const memorySchema = new mongoose.Schema({
//   coupleId: { type: String, required: true, index: true },
//   uploader: { type: String, enum: ['him', 'her'], required: true },
//   filename: String,
//   url: { type: String, required: true },
//   public_id: String,
//   resource_type: String,
//   type: { type: String, enum: ['image', 'video', 'audio', 'pdf', 'document', 'link', 'other'] },
//   title: { type: String, required: true },
//   notes: String,
//   likeCount: { type: Number, default: 0 },
//   likedBy: [String],
//   viewedBy: [String],
//   views: { type: Number, default: 0 },
//   origin: { type: String, enum: ['cloudinary', 'link'] },
//   createdAt: { type: Date, default: Date.now }
// }, { timestamps: true });

// memorySchema.index({ coupleId: 1, createdAt: -1 });
// memorySchema.index({ coupleId: 1, type: 1 });

// module.exports = mongoose.model('Memory', memorySchema);

const mongoose = require('mongoose');

const memorySchema = new mongoose.Schema({
  coupleId: {
    type: String,
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true
  },
  // notes: {
  //   type: String,
  //   default: ''
  // },
  description: {
    type: String,
    default: ''
  },
  url: {
    type: String,
    required: true
  },
  filename: String,
resource_type: { type: String, default: 'image' },
  type: { type: String, enum: ['image', 'video', 'collage',  'link'], default: 'image' },
  notes: String,
   public_id: String,
  //  resource_type: { type: String, default: 'image' },
  // type: { type: String, enum: ['image', 'video', 'collage'], default: 'image' },
 
  mediaType: {
    type: String,
    enum: ['image', 'video', 'audio'],
    default: 'image'
  },
  date: {
    type: Date,
    default: Date.now
  },
  uploader: {
    type: String,
    enum: ['boyfriend', 'girlfriend'],
    required: true
  },
  likes: [{
    type: String,
    enum: ['boyfriend', 'girlfriend']
  }],
  likeCount: {
    type: Number,
    default: 0
  },
  // ✅ Track who viewed (max 2: boyfriend + girlfriend)
  viewedBy: [{
    type: String,
    enum: ['boyfriend', 'girlfriend']
  }],
  // ✅ Total views count
  views: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// ✅ Update likeCount before saving
memorySchema.pre('save', function(next) {
  this.likeCount = this.likes?.length || 0;
  this.views = this.viewedBy?.length || 0;
  next();
});

module.exports = mongoose.model('Memory', memorySchema);