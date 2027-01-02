const { spawnSync } = require('node:child_process');

const result = spawnSync('npx', ['cucumber-js'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, HEADED: '1' }
});

process.exit(result.status ?? 1);
