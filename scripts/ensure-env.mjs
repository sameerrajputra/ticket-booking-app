// Creates server/.env from server/.env.example on first setup. Never
// overwrites an existing .env, so local changes are kept.
import { copyFileSync, existsSync } from 'node:fs';

const target = 'server/.env';
if (existsSync(target)) {
  console.log(`${target} already exists; leaving it unchanged.`);
} else {
  copyFileSync('server/.env.example', target);
  console.log(`Created ${target} from server/.env.example.`);
}