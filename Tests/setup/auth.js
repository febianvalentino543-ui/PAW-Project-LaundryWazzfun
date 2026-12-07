const request = require('supertest');
const bcrypt = require('bcrypt');
const User = require('../../models/user');
const app = require('./testApp');

const PIN_HASH = bcrypt.hashSync('1234', 10);
const OWNER_HASH = bcrypt.hashSync('ownerpass', 10);

const USER_FIXTURES = {
  owner: {
    id: 1,
    nama: 'Bpk. Umuh Muchtar',
    username: 'umuh',
    role: 'owner',
    shift: null,
    aktif: true,
    pinHash: null,
    passwordHash: OWNER_HASH
  },
  pegawai: {
    id: 2,
    nama: 'Siti Rahma',
    username: null,
    role: 'pegawai',
    shift: 'Pagi',
    aktif: true,
    pinHash: PIN_HASH,
    passwordHash: null
  }
};

function mockUserModel(vi) {
  const daftarPegawai = [USER_FIXTURES.pegawai];
  vi.spyOn(User, 'findByPk').mockImplementation(async (id) => {
    if (Number(id) === USER_FIXTURES.owner.id) return USER_FIXTURES.owner;
    if (Number(id) === USER_FIXTURES.pegawai.id) return USER_FIXTURES.pegawai;
    return null;
  });
  vi.spyOn(User, 'findOne').mockImplementation(async ({ where }) => {
    if (where && where.username) {
      return where.username === USER_FIXTURES.owner.username ? USER_FIXTURES.owner : null;
    }
    if (where && where.id) {
      return Number(where.id) === USER_FIXTURES.pegawai.id ? USER_FIXTURES.pegawai : null;
    }
    return null;
  });
  vi.spyOn(User, 'findAll').mockResolvedValue(daftarPegawai);
  return { users: USER_FIXTURES, daftarPegawai };
}

async function loginAs(role, vi) {
  const user = USER_FIXTURES[role];
  if (!user) throw new Error(`Role tidak dikenal: ${role}`);

  mockUserModel(vi);

  const agent = request.agent(app);
  let res;
  if (role === 'owner') {
    res = await agent
      .post('/login')
      .type('form')
      .send({ tab: 'owner', username: USER_FIXTURES.owner.username, password: 'ownerpass' });
  } else {
    res = await agent
      .post('/login')
      .type('form')
      .send({ tab: 'pegawai', pegawaiId: user.id, pin: '1234' });
  }

  if (res.status >= 400) {
    throw new Error(`Login ${role} gagal (status ${res.status})`);
  }
  return agent;
}

module.exports = { loginAs, mockUserModel, USER_FIXTURES, PIN_HASH, OWNER_HASH };
