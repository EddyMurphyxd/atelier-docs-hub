#!/usr/bin/env node
/* eslint-disable no-console */
const line = '─'.repeat(60);
console.log(`\n${line}`);
console.log('Local AI Content Platform — ready');
console.log(line);
console.log('Login credentials (seeded):');
console.log('  admin@local.test     / dev-admin');
console.log('  creator@local.test   / dev-creator');
console.log('  reviewer@local.test  / dev-reviewer');
console.log('');
console.log('Services:');
console.log('  Postgres        localhost:5432  (user: aicontent / aicontent_dev)');
console.log('  MinIO API       http://localhost:9000');
console.log('  MinIO console   http://localhost:9001  (minioadmin / minioadmin)');
console.log('  Backend API     http://localhost:3000  (run apps/backend separately)');
console.log('  Frontend        http://localhost:5173  (run apps/frontend separately)');
console.log(`${line}\n`);
