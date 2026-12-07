require('dotenv').config();
const bcrypt = require('bcrypt');
const sequelize = require('../config/database');
const User = require('../models/user');

async function seed() {
    try {
        await sequelize.sync({ alter: true });

        // --- Owner (Bpk. Umuh Muchtar) ---
        const ownerUsername = process.env.OWNER_USERNAME || 'umuh';
        const ownerPassword = process.env.OWNER_PASSWORD || 'ownerwazzfun123';
        const ownerPasswordHash = await bcrypt.hash(ownerPassword, 10);

        const [owner, ownerBaru] = await User.findOrCreate({
            where: { username: ownerUsername, role: 'owner' },
            defaults: {
                nama: 'Bpk. Umuh Muchtar',
                username: ownerUsername,
                role: 'owner',
                shift: null,
                pinHash: null,
                passwordHash: ownerPasswordHash,
                aktif: true
            }
        });
        if (!ownerBaru) {
            owner.nama = 'Bpk. Umuh Muchtar';
            owner.passwordHash = ownerPasswordHash;
            owner.aktif = true;
            await owner.save();
        }

        // --- Pegawai contoh ---
        const pegawaiContoh = [
            {
                nama: process.env.PEGAWAI_1_NAMA || 'Siti Rahma',
                shift: process.env.PEGAWAI_1_SHIFT || 'Pagi',
                pin: process.env.PEGAWAI_1_PIN || '1234'
            },
            {
                nama: process.env.PEGAWAI_2_NAMA || 'Budi Santoso',
                shift: process.env.PEGAWAI_2_SHIFT || 'Siang',
                pin: process.env.PEGAWAI_2_PIN || '5678'
            }
        ];

        for (const p of pegawaiContoh) {
            const pinHash = await bcrypt.hash(p.pin, 10);
            const [pegawai, pegawaiBaru] = await User.findOrCreate({
                where: { nama: p.nama, role: 'pegawai' },
                defaults: {
                    nama: p.nama,
                    username: null,
                    role: 'pegawai',
                    shift: p.shift,
                    pinHash,
                    passwordHash: null,
                    aktif: true
                }
            });
            if (!pegawaiBaru) {
                pegawai.shift = p.shift;
                pegawai.pinHash = pinHash;
                pegawai.aktif = true;
                await pegawai.save();
            }
        }

        // Selaraskan sequence id agar insert berikutnya tidak bentrok.
        await sequelize.query(
            `SELECT setval(pg_get_serial_sequence('"users"', 'id'), COALESCE((SELECT MAX(id) FROM "users"), 1))`
        );

        console.log('✅ Seeder User berhasil dijalankan!');
        console.log(`   Owner: ${ownerUsername} (password dari .env OWNER_PASSWORD)`);
        pegawaiContoh.forEach((p) => console.log(`   Pegawai: ${p.nama} — shift ${p.shift}`));
    } catch (err) {
        console.error('❌ Gagal menjalankan seeder user:', err);
    } finally {
        await sequelize.close();
    }
}

if (require.main === module) {
    seed();
}

module.exports = seed;