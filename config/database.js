require('dotenv').config(); // Baca kredensial dari .env (jangan hardcode di kode)

const { Sequelize } = require('sequelize');

// Inisialisasi Sequelize dengan koneksi PostgreSQL.
// Seluruh kredensial diambil dari environment (.env), bukan ditulis di kode.
const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
        dialect: 'postgres',
        logging: false, // Set true jika ingin melihat query SQL di terminal saat debugging
        pool: {
            max: 5,
            min: 0,
            acquire: 30000,
            idle: 10000
        }
    }
);

// Test koneksi database
async function testConnection() {
    try {
        await sequelize.authenticate();
        console.log('✅ Koneksi ke database PostgreSQL (pgAdmin) berhasil tersambung!');
    } catch (error) {
        console.error('❌ Gagal terhubung ke database:', error);
    }
}

testConnection();

module.exports = sequelize;
