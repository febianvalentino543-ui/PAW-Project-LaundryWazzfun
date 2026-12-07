const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const STATUS_ESKALASI = Object.freeze({
    BARU: 'baru',
    DITANGANI: 'ditangani'
});

// US-05: percakapan yang tidak bisa diselesaikan bot (komplain, kerusakan,
// permintaan khusus, atau bot tidak tahu) diteruskan ke owner lewat tabel ini.
const Eskalasi = sequelize.define('Eskalasi', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    chatLogId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'chat_log', key: 'id' },
        onDelete: 'SET NULL',
        comment: 'Percakapan asal eskalasi'
    },
    pesananId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'pesanan_laundry', key: 'id' },
        onDelete: 'SET NULL',
        comment: 'Pesanan terkait, jika identitas pelanggan sudah terverifikasi'
    },
    pesanUser: {
        type: DataTypes.TEXT,
        allowNull: false,
        comment: 'Pesan pelanggan yang memicu eskalasi'
    },
    alasan: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Alasan eskalasi menurut AI'
    },
    status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: STATUS_ESKALASI.BARU,
        validate: { isIn: [Object.values(STATUS_ESKALASI)] },
        comment: 'baru atau ditangani'
    },
    ditanganiOleh: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        comment: 'userId owner yang menindaklanjuti'
    },
    ditanganiPada: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Waktu eskalasi ditandai selesai'
    }
}, {
    tableName: 'eskalasi',
    timestamps: true,
    indexes: [{ fields: ['status', 'createdAt'] }]
});

module.exports = Eskalasi;
module.exports.STATUS_ESKALASI = STATUS_ESKALASI;
