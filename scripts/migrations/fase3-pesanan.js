// Migrasi fase 3: pesanan_laundry dari skema lama (service teks bebas, weightQty teks,
// totalHarga dari client) ke skema baru (kodePaket, beratKg, totalHarga dihitung server,
// estimasiSelesai, ditimbangOleh).
//
// Idempoten: aman dijalankan berkali-kali. Dipanggil otomatis oleh server.js sebelum
// sequelize.sync(), atau manual lewat `npm run migrate`.
//
// Sebelum mengubah data, seluruh isi tabel disalin ke pesanan_laundry_backup_fase3.
const { DataTypes } = require('sequelize');
const { getPaket } = require('../../config/paket');
const { STATUS, alurStatus } = require('../../services/statusFlow');
const { validasiBerat, hitungTotalHarga, hitungEstimasiSelesai } = require('../../services/harga');
const { normalisasiWA } = require('../../utils/whatsapp');

const TABEL = 'pesanan_laundry';
const TABEL_BACKUP = 'pesanan_laundry_backup_fase3';

// Tebak kodePaket dari teks layanan lama.
function tebakKodePaket(service) {
    const teks = String(service || '').toLowerCase();
    const express = /express|kilat/.test(teks);
    if (/setrika/.test(teks)) return { kode: express ? 'EXP_SETRIKA' : 'REG_SETRIKA', pasti: true };
    if (/lipat/.test(teks)) return { kode: express ? 'EXP_LIPAT' : 'REG_LIPAT', pasti: true };
    // Tidak bisa dipastikan: pakai alur terpanjang agar tidak ada status yang hilang.
    return { kode: 'REG_SETRIKA', pasti: false };
}

// "3", "3.5 kg", "3,5kg" -> 3.5. Satuan pcs atau teks tak terbaca -> null.
function parseBeratLama(weightQty) {
    if (weightQty === null || weightQty === undefined) return null;
    const teks = String(weightQty).toLowerCase().trim();
    if (!teks || /pcs|pc\b|buah|potong/.test(teks)) return null;
    const cocok = teks.match(/^(\d+(?:[.,]\d+)?)\s*(kg)?$/);
    if (!cocok) return null;
    const angka = Math.round(Number(cocok[1].replace(',', '.')) * 100) / 100;
    const cek = validasiBerat(angka);
    return cek.ok ? cek.beratKg : null;
}

function normalisasiStatusLama(status, kodePaket) {
    const peta = {
        'Dicuci': STATUS.DICUCI,
        'Disetrika': STATUS.DISETRIKA,
        'Selesai': STATUS.SIAP_DIAMBIL
    };
    let hasil = peta[status] || status;
    const paket = getPaket(kodePaket);
    if (hasil === STATUS.DISETRIKA && paket && !paket.setrika) hasil = STATUS.DICUCI;
    if (!alurStatus(kodePaket).includes(hasil)) hasil = STATUS.DITERIMA;
    return hasil;
}

// Fungsi murni: baris lama -> nilai kolom baru + catatan peringatan.
function petakanBarisLama(row) {
    const peringatan = [];
    const tebakan = tebakKodePaket(row.service);
    if (!tebakan.pasti) {
        peringatan.push(`layanan "${row.service}" tidak dikenali, dipetakan ke ${tebakan.kode}`);
    }
    const kodePaket = tebakan.kode;

    const beratKg = parseBeratLama(row.weightQty);
    let status = normalisasiStatusLama(row.status, kodePaket);
    let totalHarga = null;
    let estimasiSelesai = null;

    if (beratKg !== null) {
        totalHarga = hitungTotalHarga(kodePaket, beratKg);
        const dibuat = row.createdAt ? new Date(row.createdAt) : new Date();
        estimasiSelesai = hitungEstimasiSelesai(kodePaket, dibuat);
        if (row.totalHarga != null && Number(row.totalHarga) !== totalHarga) {
            peringatan.push(`totalHarga ${row.totalHarga} diganti ${totalHarga} sesuai katalog`);
        }
    } else if (status === STATUS.SIAP_DIAMBIL) {
        // Pesanan sudah selesai tapi beratnya tak terbaca: biarkan, simpan harga lama.
        totalHarga = row.totalHarga != null ? Number(row.totalHarga) : null;
        peringatan.push(`berat "${row.weightQty}" tak terbaca, pesanan selesai dibiarkan dengan harga lama`);
    } else {
        status = STATUS.MENUNGGU_TIMBANG;
        peringatan.push(`berat "${row.weightQty}" tak terbaca, dikembalikan ke Menunggu Timbang`);
    }

    const wa = normalisasiWA(row.phone);
    const phone = wa.ok ? wa.nomor : String(row.phone || '').replace(/\D/g, '').slice(0, 15);
    if (!wa.ok) peringatan.push(`nomor WA "${row.phone}" tidak valid: ${wa.alasan}`);

    return {
        nilai: { kodePaket, beratKg, totalHarga, estimasiSelesai, status, phone },
        peringatan
    };
}

async function tabelAda(qi, nama) {
    const daftar = await qi.showAllTables();
    return daftar.map((t) => (typeof t === 'string' ? t : t.tableName)).includes(nama);
}

async function jalankan(sequelize, log = console) {
    const qi = sequelize.getQueryInterface();

    if (!(await tabelAda(qi, TABEL))) {
        log.log('[migrasi fase3] Tabel pesanan_laundry belum ada, dibuat oleh sync. Lewati.');
        return { dimigrasi: 0 };
    }

    const kolom = await qi.describeTable(TABEL);
    if (kolom.kodePaket && !kolom.service && !kolom.weightQty) {
        return { dimigrasi: 0 };
    }

    return sequelize.transaction(async (transaction) => {
        if (!(await tabelAda(qi, TABEL_BACKUP))) {
            await sequelize.query(
                `CREATE TABLE "${TABEL_BACKUP}" AS TABLE "${TABEL}"`,
                { transaction }
            );
            log.log(`[migrasi fase3] Backup data lama di tabel ${TABEL_BACKUP}.`);
        }

        const tambah = async (nama, def) => {
            if (!kolom[nama]) await qi.addColumn(TABEL, nama, def, { transaction });
        };
        await tambah('kodePaket', { type: DataTypes.STRING(20), allowNull: true });
        await tambah('beratKg', { type: DataTypes.DECIMAL(6, 2), allowNull: true });
        await tambah('estimasiSelesai', { type: DataTypes.DATE, allowNull: true });
        await tambah('ditimbangOleh', { type: DataTypes.INTEGER, allowNull: true });
        await qi.changeColumn(TABEL, 'totalHarga', { type: DataTypes.INTEGER, allowNull: true }, { transaction });

        let dimigrasi = 0;
        if (kolom.service || kolom.weightQty) {
            const [rows] = await sequelize.query(
                `SELECT * FROM "${TABEL}" WHERE "kodePaket" IS NULL`,
                { transaction }
            );
            for (const row of rows) {
                const { nilai, peringatan } = petakanBarisLama(row);
                await sequelize.query(
                    `UPDATE "${TABEL}" SET "kodePaket" = :kodePaket, "beratKg" = :beratKg,
                     "totalHarga" = :totalHarga, "estimasiSelesai" = :estimasiSelesai,
                     "status" = :status, "phone" = :phone WHERE id = :id`,
                    { replacements: { ...nilai, id: row.id }, transaction }
                );
                peringatan.forEach((p) => log.warn(`[migrasi fase3] Nota #${row.id}: ${p}`));
                dimigrasi += 1;
            }
            if (kolom.service) await qi.removeColumn(TABEL, 'service', { transaction });
            if (kolom.weightQty) await qi.removeColumn(TABEL, 'weightQty', { transaction });
        }

        log.log(`[migrasi fase3] ${dimigrasi} pesanan lama dimigrasi.`);
        return { dimigrasi };
    });
}

module.exports = {
    tebakKodePaket,
    parseBeratLama,
    normalisasiStatusLama,
    petakanBarisLama,
    jalankan
};

if (require.main === module) {
    require('dotenv').config();
    const sequelize = require('../../config/database');
    jalankan(sequelize)
        .then(() => console.log('Migrasi fase 3 selesai.'))
        .catch((err) => {
            console.error('Migrasi fase 3 gagal:', err);
            process.exitCode = 1;
        })
        .finally(() => sequelize.close());
}
