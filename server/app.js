'use strict';

const express = require('express');
const cors = require('cors');
const asyncHandler = require('express-async-handler');
const sequelize = require('./dbConnection');
const inflection = require('inflection');

// Length of the varchar columns the words are stored in
const MAX_WORD_LENGTH = 45;

const app = express();

//CORS: only browser extensions may call the API, not arbitrary sites
app.use(cors({ origin: /^chrome-extension:\/\// }));

app.use(express.json());

// Returns unique lowercase words, or null if the input is not a list of strings
const normalizeWords = words => {
  if (!Array.isArray(words) || words.some(w => typeof w !== 'string')) {
    return null;
  }
  return [...new Set(words.map(w => w.trim().toLowerCase()).filter(Boolean))];
};

const storableWords = words => words.filter(w => w.length <= MAX_WORD_LENGTH);

app.post('/filter-unknown', asyncHandler(async (req, res) => {
  const words = normalizeWords(req.body);
  if (!words) {
    res.status(400).json({ error: 'Expected an array of words' });
    return;
  }
  if (words.length === 0) {
    res.json([]);
    return;
  }

  const [rows] = await sequelize.query(`
    SELECT name FROM eng.\`ignore\` WHERE name IN (:words)
    UNION
    SELECT eng FROM eng.word WHERE meaning IS TRUE AND eng IN (:words)
    UNION
    SELECT v.name FROM eng.variant v
      JOIN eng.word w ON v.word = w.id
      WHERE w.meaning IS TRUE AND v.name IN (:words)
  `, { replacements: { words } });

  const familiar = new Set(rows.map(row => row.name.toLowerCase()));
  res.json(words.filter(w => !familiar.has(w)));
}));

app.get('/ping', (req, res) => {
  res.json(['hello', 'war', 'is', 'over' ]);
});

app.post('/ignore', asyncHandler(async (req, res) => {
  const normalized = normalizeWords(req.body.words);
  if (!normalized) {
    res.status(400).json({ error: 'Expected "words" to be an array of words' });
    return;
  }

  const words = storableWords(normalized);
  if (words.length > 0) {
    await sequelize.query(
      'INSERT IGNORE INTO eng.`ignore` (name) VALUES :rows',
      { replacements: { rows: words.map(w => [w]) } }
    );
  }
  res.json('done');
}));

app.post('/know', asyncHandler(async (req, res) => {
  const normalized = normalizeWords(req.body.words);
  if (!normalized) {
    res.status(400).json({ error: 'Expected "words" to be an array of words' });
    return;
  }

  const withSingulars = normalized.concat(
    normalized.map(w => inflection.singularize(w))
  );
  const words = storableWords([...new Set(withSingulars)]);
  if (words.length > 0) {
    await sequelize.query(`
      INSERT INTO eng.word (eng, meaning) VALUES :rows
      ON DUPLICATE KEY UPDATE meaning = 1
    `, { replacements: { rows: words.map(w => [w, 1]) } });
  }
  res.json('done');
}));

// Express recognizes error handlers by their four arguments
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: 'Request failed' });
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
