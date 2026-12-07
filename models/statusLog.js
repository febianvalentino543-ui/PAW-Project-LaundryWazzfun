const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Riwayat perubahan status pesanan. Dipakai untuk metrik M-01 di dashboard owner.
const StatusLog = sequelize.define('StatusLog', {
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
        onDelete: 'CASCADE'
    },
    dari: {
        type: DataTypes.STRING(30),
        allowNull: true,
        comment: 'Status sebelum. Null untuk pesanan baru'
    },
    ke: {
        type: DataTypes.STRING(30),
        allowNull: false
    },
    userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        comment: 'Null jika dibuat pelanggan (tanpa login)'
    },
    alasan: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Alasan koreksi saat owner memundurkan status'
    }
}, {
    tableName: 'status_log',
    timestamps: true,
    updatedAt: false,
    indexes: [{ fields: ['pesananId', 'createdAt'] }]
});

module.exports = StatusLog;
