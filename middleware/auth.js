// const jwt = require('jsonwebtoken');

// const authMiddleware = (req, res, next) => {
//   const token = req.headers.authorization?.split(' ')[1];
  
//   if (!token) {
//     return res.status(401).json({ error: 'No token provided' });
//   }
  
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
//     req.coupleId = decoded.coupleId;
//     req.role = decoded.role;
//     next();
//   } catch (error) {
//     res.status(401).json({ error: 'Invalid token' });
//   }
// };

// module.exports = authMiddleware;

const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Your app uses ONLY coupleId
    req.coupleId = decoded.coupleId || null;

    // Optional: if any userId exists, you can store it. (Doesn't break anything)
    req.userId = decoded.userId || null;

    req.role = decoded.role || null;

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

module.exports = authMiddleware;
