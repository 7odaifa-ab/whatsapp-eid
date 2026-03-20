const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const AdvancedNameProcessor = require('./4-advanced-processor');

const app = express();
const PORT = 3001;

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, 'contacts-' + Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// Serve static files
app.use(express.static('public'));
app.use(express.json());

// Initialize processor
const processor = new AdvancedNameProcessor();

// API Routes
app.get('/api/config', (req, res) => {
  res.json(processor.config);
});

app.post('/api/config', (req, res) => {
  try {
    processor.updateConfig(req.body);
    processor.saveConfig();
    res.json({ success: true, message: 'Configuration updated successfully' });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No file uploaded' });
  }

  try {
    const filePath = req.file.path;
    const wb = XLSX.readFile(filePath);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws);

    // Get sample of contacts for preview
    const sample = rows.slice(0, 10).map((row, index) => ({
      index: index + 1,
      name: row.name || '',
      phone: row.phone || '',
      custom_name: row.custom_name || ''
    }));

    res.json({
      success: true,
      file: {
        path: filePath,
        originalName: req.file.originalname,
        totalContacts: rows.length
      },
      sample
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/process', (req, res) => {
  try {
    const { filePath, options } = req.body;
    
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(400).json({ success: false, error: 'File not found' });
    }

    // Create output filename
    const outputPath = filePath.replace(/(\.[^.]+)$/, '_processed$1');
    
    // Process the file
    const result = processor.processContactsFile(filePath, outputPath, options);

    res.json({
      success: true,
      result,
      outputPath
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/demo', (req, res) => {
  try {
    const { testNames, options } = req.body;
    
    const results = testNames.map(name => {
      const processed = processor.processName(name, options);
      return {
        original: name,
        processed: processed || '(rejected)',
        isProcessed: processed !== ''
      };
    });

    res.json({ success: true, results });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.get('/api/download/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join('uploads', filename);
  
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ success: false, error: 'File not found' });
  }
});

// Main UI route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'name-processor.html'));
});

app.listen(PORT, () => {
  console.log(`🌐 Name Processor UI running on http://localhost:${PORT}`);
  console.log(`📁 Uploads directory: ./uploads`);
  console.log(`📋 Open your browser and navigate to http://localhost:${PORT}`);
});

module.exports = app;
