const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { DAFTAR_KODE } = require('../config/paket');
const { STATUS } = require('../services/statusFlow');

const Pesanan = sequelize.define('Pesanan', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
        comment: 'ID Nota otomatis (Auto Increment)'
    },
    customerName: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'Nama lengkap pelanggan'
    },
    phone: {
        type: DataTypes.STRING(15),
        allowNull: false,
        comment: 'Nomor WhatsApp, dinormalisasi ke format 62xxx'
    },
    kodePaket: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: { isIn: [DAFTAR_KODE] },
        comment: 'Kode paket dari config/paket.js'
    },
    beratKg: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: true,
        comment: 'Berat hasil timbang (kg). Null sampai ditimbang pegawai/owner'
    },
    totalHarga: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Total harga (rupiah) dihitung server dari katalog. Null sampai ditimbang'
    },
    status: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: STATUS.MENUNGGU_TIMBANG,
        comment: 'Status sesuai alur paket (services/statusFlow.js)'
    },
    estimasiSelesai: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: 'Estimasi selesai, dihitung server saat ditimbang'
    },
    ditimbangOleh: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL',
        comment: 'userId yang menimbang'
    },
    catatan: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Catatan khusus dari pelanggan'
    }
}, {
    tableName: 'pesanan_laundry',
    timestamps: true
});

module.exports = Pesanan;
