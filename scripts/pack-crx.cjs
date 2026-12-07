// Signs a release zip into a CRX3 for Verified CRX Uploads, and verifies one.
//
//   node scripts/pack-crx.cjs --zip dist/lowercase-is-a-mood-1.0.1.zip --key upload-key.pem
//   node scripts/pack-crx.cjs --verify dist/lowercase-is-a-mood-1.0.1.crx --zip dist/lowercase-is-a-mood-1.0.1.zip
//
// The zip is embedded unchanged, so the uploaded package is the attested artifact.

const crypto = require('node:crypto');
const fs = require('node:fs');
const { parseArgs } = require('node:util');

const MAGIC = Buffer.from('Cr24');
const VERSION = 3;
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
// Chromium signs this context string, the signed header length, the header, then the zip.
const SIGNATURE_CONTEXT = Buffer.concat([Buffer.from('CRX3 SignedData'), Buffer.from([0])]);
const PROOF_FIELD = 2;
const SIGNED_HEADER_FIELD = 10000;

function uint32le(value) {
  const out = Buffer.alloc(4);
  out.writeUInt32LE(value);
  return out;
}

function varint(value) {
  const bytes = [];
  let rest = value;
  do {
    const byte = rest & 0x7f;
    rest >>>= 7;
    bytes.push(rest > 0 ? byte | 0x80 : byte);
  } while (rest > 0);
  return Buffer.from(bytes);
}

function protobufField(number, payload) {
  return Buffer.concat([varint((number << 3) | 2), varint(payload.length), payload]);
}

function readVarint(buffer, offset) {
  let value = 0;
  let shift = 0;
  let cursor = offset;
  for (;;) {
    if (cursor >= buffer.length) throw new Error('truncated varint in the CRX header');
    const byte = buffer[cursor++];
    value += (byte & 0x7f) * 2 ** shift;
    shift += 7;
    if ((byte & 0x80) === 0) return [value, cursor];
  }
}

// Only the length-delimited fields this format uses; anything else is skipped.
function readFields(buffer) {
  const fields = new Map();
  let cursor = 0;
  while (cursor < buffer.length) {
    const [tag, afterTag] = readVarint(buffer, cursor);
    const [length, afterLength] = readVarint(buffer, afterTag);
    if ((tag & 7) !== 2) throw new Error(`unsupported wire type in field ${tag >>> 3}`);
    const value = buffer.subarray(afterLength, afterLength + length);
    if (value.length !== length) throw new Error('truncated field in the CRX header');
    if (!fields.has(tag >>> 3)) fields.set(tag >>> 3, []);
    fields.get(tag >>> 3).push(value);
    cursor = afterLength + length;
  }
  return fields;
}

function crxId(publicKeyDer) {
  return crypto.createHash('sha256').update(publicKeyDer).digest().subarray(0, 16);
}

// Chrome shows an extension id as 32 letters in a-p, one per nibble of the id.
function crxIdString(id) {
  return [...id].flatMap((byte) => [byte >> 4, byte & 0x0f]).map((nibble) => 'abcdefghijklmnop'[nibble]).join('');
}

function signedPayload(signedHeaderData, zip) {
  return Buffer.concat([SIGNATURE_CONTEXT, uint32le(signedHeaderData.length), signedHeaderData, zip]);
}

function pack(zip, privateKeyPem) {
  if (!zip.subarray(0, 4).equals(ZIP_MAGIC)) throw new Error('the package to sign is not a zip file');

  const privateKey = crypto.createPrivateKey(privateKeyPem);
  if (privateKey.asymmetricKeyType !== 'rsa') throw new Error(`the signing key must be RSA, got ${privateKey.asymmetricKeyType}`);
  const { modulusLength } = privateKey.asymmetricKeyDetails;
  if (modulusLength < 2048) throw new Error(`the signing key must be at least 2048 bits, got ${modulusLength}`);

  const publicKeyDer = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'der' });
  const signedHeaderData = protobufField(1, crxId(publicKeyDer));
  const signature = crypto.sign('sha256', signedPayload(signedHeaderData, zip), privateKey);
  const proof = Buffer.concat([protobufField(1, publicKeyDer), protobufField(2, signature)]);
  const header = Buffer.concat([protobufField(PROOF_FIELD, proof), protobufField(SIGNED_HEADER_FIELD, signedHeaderData)]);

  return Buffer.concat([MAGIC, uint32le(VERSION), uint32le(header.length), header, zip]);
}

function verify(crx) {
  if (!crx.subarray(0, 4).equals(MAGIC)) throw new Error('not a CRX file: missing the Cr24 magic');
  const version = crx.readUInt32LE(4);
  if (version !== VERSION) throw new Error(`unsupported CRX version ${version}`);
  const headerLength = crx.readUInt32LE(8);
  const header = crx.subarray(12, 12 + headerLength);
  if (header.length !== headerLength) throw new Error('the CRX header is truncated');
  const zip = crx.subarray(12 + headerLength);

  const fields = readFields(header);
  const [signedHeaderData] = fields.get(SIGNED_HEADER_FIELD) ?? [];
  const proofs = fields.get(PROOF_FIELD) ?? [];
  if (!signedHeaderData) throw new Error('the CRX header has no signed header data');
  if (proofs.length !== 1) throw new Error(`expected one RSA proof, found ${proofs.length}`);

  const proof = readFields(proofs[0]);
  const [publicKeyDer] = proof.get(1) ?? [];
  const [signature] = proof.get(2) ?? [];
  if (!publicKeyDer || !signature) throw new Error('the RSA proof is missing its key or signature');

  const publicKey = crypto.createPublicKey({ key: publicKeyDer, format: 'der', type: 'spki' });
  if (!crypto.verify('sha256', signedPayload(signedHeaderData, zip), publicKey, signature)) {
    throw new Error('the CRX signature does not match its contents');
  }

  const id = crxId(publicKeyDer);
  const declaredId = readFields(signedHeaderData).get(1)?.[0];
  if (!declaredId?.equals(id)) throw new Error('the signed header data declares a different id than the signing key');
  if (!zip.subarray(0, 4).equals(ZIP_MAGIC)) throw new Error('the signed payload is not a zip file');

  return {
    id: crxIdString(id),
    publicKeySha256: crypto.createHash('sha256').update(publicKeyDer).digest('hex'),
    zip,
    zipSha256: crypto.createHash('sha256').update(zip).digest('hex'),
  };
}

module.exports = { pack, verify, crxIdString };

if (require.main === module) {
  const { values } = parseArgs({ options: {
    zip: { type: 'string' },
    key: { type: 'string' },
    out: { type: 'string' },
    verify: { type: 'string' },
  } });

  if (values.verify) {
    const result = verify(fs.readFileSync(values.verify));
    if (values.zip) {
      const expected = fs.readFileSync(values.zip);
      if (!result.zip.equals(expected)) throw new Error(`the signed payload is not ${values.zip}`);
      console.log(`payload matches ${values.zip}`);
    }
    console.log(`signature ok\nid ${result.id}\npublic key sha256 ${result.publicKeySha256}\npayload sha256 ${result.zipSha256}`);
  } else {
    if (!values.zip || !values.key) throw new Error('usage: --zip <package.zip> --key <privatekey.pem> [--out <file.crx>]');
    const out = values.out ?? values.zip.replace(/\.zip$/, '.crx');
    const crx = pack(fs.readFileSync(values.zip), fs.readFileSync(values.key));
    fs.writeFileSync(out, crx, { mode: 0o644 });
    console.log(`${out}\nid ${verify(crx).id}`);
  }
}
