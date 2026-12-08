import { readFileSync, writeFileSync } from 'node:fs';

const version = process.argv[2] ?? '';
const match = /^(\d+\.\d+\.\d+)(-rc\.\d+)?$/.exec(version);
if (!match) {
  console.error(`Invalid version "${version}". Use X.Y.Z or X.Y.Z-rc.N (for example 2.0.0 or 2.0.0-rc.1).`);
  process.exit(1);
}

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');

const pkg = read('package.json');
pkg.version = version;
write('package.json', pkg);

const manifest = {};
for (const [key, value] of Object.entries(read('manifest.json'))) {
  if (key === 'version_name') continue;
  manifest[key] = key === 'version' ? match[1] : value;
  if (key === 'version' && match[2]) manifest.version_name = version;
}
write('manifest.json', manifest);

console.log(`package.json ${version}, manifest.json version ${match[1]}${match[2] ? `, version_name ${version}` : ''}`);
