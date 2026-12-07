const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const { pack, verify } = require('../scripts/pack-crx.cjs');

const root = path.join(__dirname, '..');
const key = (bits = 2048) => crypto.generateKeyPairSync('rsa', { modulusLength: bits })
  .privateKey.export({ type: 'pkcs8', format: 'pem' });

function releaseZip() {
  const outDir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'crx-'));
  const zip = execFileSync('sh', ['scripts/package.sh'], {
    cwd: root,
    env: { ...process.env, OUT_DIR: outDir },
    encoding: 'utf8',
  }).trim();
  const bytes = fs.readFileSync(zip);
  fs.rmSync(outDir, { recursive: true, force: true });
  return bytes;
}

const zip = releaseZip();
const signingKey = key();

test('the packed CRX is a CRX3 whose signature verifies', () => {
  const crx = pack(zip, signingKey);
  assert.equal(crx.subarray(0, 4).toString(), 'Cr24');
  assert.equal(crx.readUInt32LE(4), 3);
  const result = verify(crx);
  assert.match(result.id, /^[a-p]{32}$/);
  assert.equal(result.publicKeySha256.length, 64);
});

test('the signed payload is the release zip, byte for byte', () => {
  const result = verify(pack(zip, signingKey));
  assert.ok(result.zip.equals(zip), 'the CRX payload must be the zip that was signed');
  assert.equal(result.zipSha256, crypto.createHash('sha256').update(zip).digest('hex'));
});

test('the id comes from the signing key and is stable across packs', () => {
  const first = verify(pack(zip, signingKey)).id;
  const second = verify(pack(Buffer.concat([zip]), signingKey)).id;
  assert.equal(first, second, 'the same key must always produce the same upload id');
  assert.notEqual(first, verify(pack(zip, key())).id, 'a different key must produce a different id');
});

test('a tampered payload fails verification', () => {
  const crx = pack(zip, signingKey);
  crx[crx.length - 1] ^= 0xff;
  assert.throws(() => verify(crx), /signature does not match/);
});

test('a tampered public key fails verification', () => {
  const crx = pack(zip, signingKey);
  // The key sits in the header, before the zip payload.
  const headerEnd = 12 + crx.readUInt32LE(8);
  crx[headerEnd - 1] ^= 0xff;
  assert.throws(() => verify(crx));
});

test('only an RSA key of at least 2048 bits can sign', () => {
  const ec = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    .privateKey.export({ type: 'pkcs8', format: 'pem' });
  assert.throws(() => pack(zip, ec), /must be RSA/);
  assert.throws(() => pack(zip, key(1024)), /at least 2048 bits/);
});

test('only a zip can be signed, and only a CRX3 can be verified', () => {
  assert.throws(() => pack(Buffer.from('not a zip'), signingKey), /not a zip file/);
  assert.throws(() => verify(Buffer.from('not a crx')), /missing the Cr24 magic/);
  const wrongVersion = pack(zip, signingKey);
  wrongVersion.writeUInt32LE(2, 4);
  assert.throws(() => verify(wrongVersion), /unsupported CRX version 2/);
});
