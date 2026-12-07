// Identitas toko untuk footer. Nilai dari .env; kosong berarti barisnya tidak ditampilkan.
function bersih(nilai) {
  return typeof nilai === 'string' ? nilai.trim() : '';
}

function getToko(env = process.env) {
  const wa = bersih(env.STORE_WA).replace(/\D/g, '');
  return {
    nama: bersih(env.STORE_NAME) || 'Wazzfun Laundry',
    alamat: bersih(env.STORE_ADDRESS),
    jamBuka: bersih(env.STORE_HOURS),
    wa,
    waLink: wa ? `https://wa.me/${wa}` : ''
  };
}

module.exports = { getToko };
