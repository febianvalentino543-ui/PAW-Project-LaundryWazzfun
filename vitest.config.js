// Konfigurasi Vitest untuk Wazzfun Laundry.
// - setupFiles: menjalankan Tests/setup/setup.js sebelum tiap test (set NODE_ENV=test, dsb).
// - coverage: hanya menghitung folder aplikasi, bukan app.js/server.js (hanya start-up server).
module.exports = {
  test: {
    environment: 'node',
    setupFiles: ['./Tests/setup/setup.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'config/**/*.js',
        'controllers/**/*.js',
        'middlewares/**/*.js',
        'models/**/*.js',
        'routes/**/*.js',
        'services/**/*.js',
        'utils/**/*.js',
      ],
      exclude: [
        '**/node_modules/**',
        'Tests/**',
        'coverage/**',
      ],
    },
  },
};
