const express = require('express');
const router = express.Router();
const multer = require('multer');
const { processUploads } = require('../services/upload.service');
const { requireAuth } = require('../middleware/auth');

const storage = multer.memoryStorage();
const upload = multer({ storage });

router.post('/', requireAuth, upload.array('files', 20), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const result = await processUploads(req.files);
    res.json({ message: 'Files processed successfully', ...result });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Failed to process files' });
  }
});

module.exports = router;
