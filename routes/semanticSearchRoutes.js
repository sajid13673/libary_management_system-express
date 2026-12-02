const express = require('express');
const { semanticSearch } = require('../controllers/semanticSearchController');
const router = express.Router();

router.post('/search', semanticSearch);

module.exports = router;