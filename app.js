require('dotenv').config(); // WAJIB di baris paling atas agar .env terbaca

const express = require('express');
const path = require('path');
const logger = require('./middlewares/logger');
const sessionMiddleware = require('./middlewares/session');
const { attachUser } = require('./middlewares/auth');
const sequelize = require('./config/database');
const routes = require('./routes');

const app = express();

// 1. Set View Engine EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 2. Middleware untuk Parsing JSON dan URL-encoded form data
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3. Pasang Static Files (CSS, Gambar, dll dari folder public/views/assets)
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'views')));

// 4. Pasang Express Session & Auth User Attach
app.use(sessionMiddleware(sequelize));
app.use(attachUser);

// 5. Pasang Custom Logger Middleware (mencatat request ke logs/logger.md)
//    Dinonaktifkan saat test agar logs/logger.md tidak terisi dari pengujian.
if (process.env.NODE_ENV !== 'test') {
    app.use(logger);
}

// 6. Pasang Routing Utama Aplikasi
app.use('/', routes);

// app.js hanya menyusun & meng-export app Express.
// Sinkronisasi database dan app.listen() ada di server.js.
module.exports = app;
