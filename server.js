const express = require('express');
const path = require('path');
const data = require('./data');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.get('/api/regions', (req, res) => res.json(data.regions));
app.get('/api/substances', (req, res) => res.json(data.substances));

app.listen(PORT, () => console.log(`Сервер: http://localhost:${PORT}`));