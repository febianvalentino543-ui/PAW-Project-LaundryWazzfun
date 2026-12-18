require('dotenv').config(); // Baca konfigurasi dari .env

const app = require('./app');
const config = require('./config/config');
const sequelize = require('./config/database');
const Pesanan = require('./models/pesanan');
const ChatLog = require('./models/chatLog');
const Eskalasi = require('./models/eskalasi');
const User = require('./models/user');
const NotifLog = require('./models/notifLog');
const { startBot } = require('./bot/bot');

// Relasi tabel fase 6. Didefinisikan sekali di sini agar semua model sudah termuat
// sebelum sequelize.sync() membuat/menyesuaikan tabel.
ChatLog.belongsTo(Pesanan, { foreignKey: 'pesananId', onDelete: 'SET NULL' });
Eskalasi.belongsTo(ChatLog, { foreignKey: 'chatLogId', onDelete: 'SET NULL' });
Eskalasi.belongsTo(Pesanan, { foreignKey: 'pesananId', onDelete: 'SET NULL' });
Eskalasi.belongsTo(User, { foreignKey: 'ditanganiOleh', onDelete: 'SET NULL' });
NotifLog.belongsTo(Pesanan, { foreignKey: 'pesananId', onDelete: 'CASCADE' });

// 1. Sinkronisasi model database & jalankan migrasi data lama fase 3
sequelize.sync({ alter: true }) // alter: true akan menyesuaikan tabel jika ada perubahan kolom
    .then(async () => {
        console.log('✅ Database PostgreSQL berhasil disinkronkan (Sequelize)');
        try {
            const migrasiFase3 = require('./scripts/migrations/fase3-pesanan');
            await migrasiFase3.jalankan(sequelize);
        } catch (migErr) {
            console.error('⚠️ Peringatan migrasi fase 3:', migErr.message);
        }
    })
    .catch(err => {
        console.error('❌ Gagal sinkronisasi database:', err);
    });

// 2. Jalankan Server
app.listen(config.port, () => {
    console.log(`==================================================`);
    console.log(`🚀 Server ${config.appName} sedang berjalan!`);
    console.log(`🔗 Akses web di: http://localhost:${config.port}`);
    console.log(`==================================================`);

    if (process.env.TELEGRAM_POLLING !== 'false' && process.env.NODE_ENV !== 'test') {
        startBot();
    } else {
        console.log('[TELEGRAM] Long polling nonaktif');
    }
});
