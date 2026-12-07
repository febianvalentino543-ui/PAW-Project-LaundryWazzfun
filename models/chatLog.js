const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Catatan setiap percakapan chatbot, berhasil maupun gagal (US-04/US-05).
// Dipakai owner untuk memantau rata-rata waktu respons bot dan rasio pertanyaan terjawab.
const ChatLog = sequelize.define('ChatLog', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    sesiId: {
        type: DataTypes.STRING(64),
        allowNull: true,
        comment: 'ID sesi pengirim (req.sessionID). Null jika tidak diketahui'
    },
    pesanUser: {
        type: DataTypes.TEXT,
        allowNull: false,
        comment: 'Pesan asli dari pelanggan'
    },
    balasan: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Balasan yang dikirim ke pelanggan. Null jika request gagal'
    },
    model: {
        type: DataTypes.STRING(60),
        allowNull: true,
        comment: 'Model yang dipakai (mis. gemini-3.8-flash) atau "guard" untuk balasan penolakan lokal'
    },
    waktuResponsMs: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: 'Lama proses dari pesan masuk sampai balasan siap (milidetik)'
    },
    pesananId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'pesanan_laundry', key: 'id' },
        onDelete: 'SET NULL',
        comment: 'Pesanan terverifikasi yang dibahas, jika ada'
    },
    dijawab: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'True jika pelanggan menerima balasan, false jika semua model gagal'
    },
    dieskalasi: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'True jika percakapan diteruskan ke owner'
    },
    alasanEskalasi: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Alasan singkat eskalasi dari AI'
    },
    error: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Pesan error teknis jika request gagal'
    }
}, {
    tableName: 'chat_log',
    timestamps: true,
    updatedAt: false,
    indexes: [
        { fields: ['createdAt'] },
        { fields: ['sesiId'] }
    ]
});

module.exports = ChatLog;
