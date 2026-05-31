const requireAuth = (req, res, next) => {
  if (req.session && req.session.teacherId) {
    return next();
  } else {
    return res.status(401).json({ message: 'Unauthorized. Please log in.' });
  }
};

module.exports = {
  requireAuth
};
