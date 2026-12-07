const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
    },
    nama: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Nama lengkap user atau pegawai'
    },
    username: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Username unik khusus untuk owner'
    },
    role: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Role pengguna: owner atau pegawai'
    },
    shift: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Shift kerja pegawai: Pagi, Siang, Malam, atau null untuk owner'
    },
    pinHash: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Hash PIN 4-6 digit khusus pegawai'
    },
    passwordHash: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: 'Hash password khusus owner'
    },
    aktif: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        comment: 'Status aktif user'
    }
}, {
    tableName: 'users',
    timestamps: true,
    indexes: [
        { unique: true, fields: ['username'], name: 'users_username_unique' }
    ]
});

module.exports = User;
