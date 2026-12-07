const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const NotifLog = sequelize.define('NotifLog', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    pesananId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'pesanan_laundry', key: 'id' },
        onDelete: 'CASCADE',
        comment: 'ID pesanan terkait'
    },
    nomor: {
        type: DataTypes.STRING(20),
        allowNull: false,
        comment: 'Nomor WhatsApp penerima (format terstandarisasi)'
    },
    isi: {
        type: DataTypes.TEXT,
        allowNull: false,
        comment: 'Isi teks pesan WhatsApp yang dikirim'
    },
    status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'terkirim',
        comment: 'Status pengiriman: terkirim atau gagal'
    },
    alasanGagal: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Keterangan jika pengiriman gagal'
    }
}, {
    tableName: 'notif_log',
    timestamps: true,
    indexes: [
        { fields: ['pesananId'] },
        { fields: ['status'] }
    ]
});

module.exports = NotifLog;
