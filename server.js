// Updated server.js AFTER cleanup is done
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// ✅ KEEP the import
const Presence = require('./models/Presence');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: [
  process.env.FRONTEND_URL,
  "http://localhost:5173",
  "http://localhost:5174"
],

    methods: ["GET", "POST", "PATCH", "DELETE"],
    credentials: true
  }
});

app.set('io', io);

// ========================================
// MIDDLEWARE
// ========================================
app.use(cors({
  origin: [
    process.env.FRONTEND_URL,
    "http://localhost:5173",
    "http://localhost:5174"
  ],
  credentials: true
}));



app.use(express.json({ limit: '50mb' }));

// Make io available to all routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ========================================
// MONGODB CONNECTION
// ========================================
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/couple-app')
  .then(() => {
    console.log('✅ MongoDB connected');
    // ❌ REMOVE THIS LINE (cleanup is already done)
    // cleanupPresence();
  })
  .catch(err => console.error('❌ MongoDB error:', err));

// ========================================
// PRESENCE CLEANUP FUNCTION
// ========================================
// ❌ KEEP THE FUNCTION (in case you need it later)
// But COMMENT OUT the call above so it doesn't run every restart
const cleanupPresence = async () => {
  try {
    console.log('🔄 Starting presence cleanup...');
    
    // Delete all old presence data
    await Presence.deleteMany({});
    console.log('✅ Deleted all old presence data');

    // Drop all indexes except _id
    await Presence.collection.dropIndexes();
    console.log('✅ Dropped old indexes');

    // Recreate indexes from schema
    await Presence.syncIndexes();
    console.log('✅ Recreated indexes from schema');
    
  } catch (err) {
    console.error('❌ Cleanup failed:', err.message);
  }
};

// ========================================
// HEALTH CHECK
// ========================================
app.get('/', (req, res) => {
  res.json({ message: 'Couple App Backend running!' });
});

// ========================================
// SOCKET.IO SETUP WITH AUTHENTICATION
// ========================================

// Socket.io authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  
  if (!token) {
    console.log('⚠️ Socket connection without token (guest mode)');
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.userId;
    socket.role = decoded.role;
    socket.coupleId = decoded.coupleId;
    console.log(`✅ Authenticated socket: ${decoded.role} from couple ${decoded.coupleId}`);
    next();
  } catch (err) {
    console.error('❌ Socket auth error:', err.message);
    next();
  }
});

// Socket.io Connection Handler
io.on('connection', (socket) => {
  console.log('👤 User connected:', socket.id);
  
  // Join couple room
  socket.on('join-couple', (coupleId) => {
    socket.join(coupleId);
    console.log(`👥 Socket ${socket.id} joined room: ${coupleId}`);
  });
  
  // Typing indicators
  socket.on('typing-start', (data) => {
    socket.to(data.coupleId).emit('partner-typing', true);
  });
  
  socket.on('typing-stop', (data) => {
    socket.to(data.coupleId).emit('partner-typing', false);
  });
  
  // Presence heartbeat
  socket.on('presence-heartbeat', (data) => {
    socket.to(data.coupleId).emit('presence-updated', data);
  });
  
  socket.on('disconnect', () => {
    console.log('❌ User disconnected:', socket.id);
  });
});

// ========================================
// API ROUTES
// ========================================

// Auth routes
app.use('/api/auth', require('./routes/auth'));

// Messages
app.use('/api/messages', require('./routes/messages'));

// Love Letters
app.use('/api/love-letters', require('./routes/loveLetters'));

// Special Dates
app.use('/api/special-dates', require('./routes/specialDates'));

// Journals
app.use('/api/journals', require('./routes/journals'));

// Music (Playlists, Songs, Listening)
app.use('/api/music', require('./routes/music'));

// Memories
app.use('/api/memories', require('./routes/memories'));

// Notifications
app.use('/api/notifications', require('./routes/notifications'));

// Presence
app.use('/api/presence', require('./routes/presence'));

// Bucket List (if exists)
app.use('/api/bucket-list', require('./routes/bucketList'));

// Couple
app.use('/api/couple', require('./routes/couple'));

// Games
app.use('/api/games', require('./routes/games'));

// Game Results
app.use('/api/game-results', require('./routes/gameResults'));

// Display Names
app.use('/api/display-names', require('./routes/displayNames'));

// Testimonials
app.use('/api/testimonials', require('./routes/testimonials'));


app.use('/api/push', require('./routes/push'));

// ========================================
// ERROR HANDLING
// ========================================
app.use((err, req, res, next) => {
  console.error('🔥 Error:', err);
  res.status(err.status || 500).json({ 
    error: err.message || 'Internal server error' 
  });
});

// ========================================
// START SERVER
// ========================================
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 Socket.io ready for real-time connections`);
});

module.exports = server;