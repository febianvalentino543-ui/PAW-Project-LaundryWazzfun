// Target metrik PRD yang dipakai dashboard owner.
// Nilai ini hanya ambang penilaian, bukan data statistik. Angka capaian selalu
// dihitung dari database (StatusLog dan ChatLog), tidak pernah dari hardcode.
const TARGET_M01_MS = 60 * 1000; // ≤ 1 menit
const TARGET_M02_MS = 5 * 60 * 1000; // ≤ 5 menit

module.exports = { TARGET_M01_MS, TARGET_M02_MS };
