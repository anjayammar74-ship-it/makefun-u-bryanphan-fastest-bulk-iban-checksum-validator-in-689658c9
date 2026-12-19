// Fastest Bulk IBAN Checksum Validator in Node.
// One pass over the raw input bytes: spaces skipped, a-z upper-cased in
// place, pattern checked while scanning, and the ISO 13616 mod-97
// remainder accumulated with lazy reduction (the running value is only
// reduced once it grows past 4e13, so exact-integer arithmetic in a
// double is never at risk and the % operator runs every few chars).
// Lines that are already decided (bad leading letters, bad check
// digits, illegal character, over-long) jump straight to the next LF
// with Buffer.indexOf instead of scanning the rest of the line.
// Answers are written byte by byte into one preallocated buffer.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.argv[2] ?? '/input';
const outDir = process.argv[3] ?? '/output';

let inName = '';
for (const name of readdirSync(inDir)) {
  if (name.endsWith('.in')) { inName = name; break; }
}
const buf = readFileSync(inDir + '/' + inName);
const n = buf.length;

// Output: at most 11 bytes per line ("XX INVALID\n"). Lines average far
// more input bytes than that, so n + slack almost always suffices; the
// buffer grows (rarely) if a test is mostly empty lines.
let cap = n + 65536;
let out = Buffer.allocUnsafe(cap);
let o = 0;

function grow(need) {
  let next = cap * 2;
  while (next < need) next *= 2;
  const bigger = Buffer.allocUnsafe(next);
  out.copy(bigger, 0, 0, o);
  out = bigger;
  cap = next;
}

// Write "CC VALID\n" (valid=1) or "CC INVALID\n" (valid=0).
function answer(c0, c1, valid) {
  if (o + 11 > cap) grow(o + 11);
  out[o] = c0;
  out[o + 1] = c1;
  out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86;  // V
    out[o + 4] = 65;  // A
    out[o + 5] = 76;  // L
    out[o + 6] = 73;  // I
    out[o + 7] = 68;  // D
    out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73;  // I
    out[o + 4] = 78;  // N
    out[o + 5] = 86;  // V
    out[o + 6] = 65;  // A
    out[o + 7] = 76;  // L
    out[o + 8] = 73;  // I
    out[o + 9] = 68;  // D
    out[o + 10] = 10;
    o += 11;
  }
}

// Per-byte tables for the body loop: acc = acc * MUL[b] + ADD[b], and
// LEN[b] counts compact characters. MUL 0 marks an illegal byte; a
// space is the identity (MUL 1, ADD 0, LEN 0) so it needs no branch.
const MUL = new Int32Array(256);
const ADD = new Int32Array(256);
const LEN = new Int32Array(256);
MUL[32] = 1;
for (let b = 48; b <= 57; b++) { MUL[b] = 10; ADD[b] = b - 48; LEN[b] = 1; }
for (let b = 65; b <= 90; b++) { MUL[b] = 100; ADD[b] = b - 55; LEN[b] = 1; }
for (let b = 97; b <= 122; b++) { MUL[b] = 100; ADD[b] = b - 87; LEN[b] = 1; }

let i = 0;
while (i < n) {
  // First non-space byte of the line.
  let b = buf[i];
  while (b === 32) {
    i++;
    if (i >= n) break;
    b = buf[i];
  }
  if (i >= n) break; // trailing spaces after the last LF: no line
  if (b === 10) { answer(88, 88, 0); i++; continue; } // empty line
  // Upper-case a-z; anything that is not A-Z now means XX INVALID.
  if (b >= 97 && b <= 122) b -= 32;
  if (b < 65 || b > 90) {
    answer(88, 88, 0);
    const eol = buf.indexOf(10, i);
    i = eol === -1 ? n : eol + 1;
    continue;
  }
  const c0 = b;
  i++;

  // Second non-space byte.
  let c1 = -1;
  while (i < n) {
    b = buf[i];
    if (b === 32) { i++; continue; }
    if (b === 10) break;
    if (b >= 97 && b <= 122) b -= 32;
    if (b >= 65 && b <= 90) c1 = b;
    i++;
    break;
  }
  if (c1 === -1) {
    // Fewer than two leading ASCII letters (or the second is junk).
    answer(88, 88, 0);
    const eol = buf.indexOf(10, i);
    i = eol === -1 ? n : eol + 1;
    continue;
  }

  // Check digits: compact positions 2 and 3 must both be digits.
  let d2 = -1;
  let d3 = -1;
  while (i < n && d3 === -1) {
    b = buf[i];
    if (b === 32) { i++; continue; }
    if (b === 10) break;
    if (b >= 48 && b <= 57) {
      if (d2 === -1) d2 = b - 48; else d3 = b - 48;
      i++;
    } else break;
  }
  if (d3 === -1) {
    answer(c0, c1, 0);
    const eol = buf.indexOf(10, i);
    i = eol === -1 ? n : eol + 1;
    continue;
  }

  // Body: compact positions 4.. . Pattern [A-Z0-9], length cap 34.
  // Accumulate the rearranged number's body part mod 97 lazily.
  let len = 4;
  let acc = 0;
  let bad = 0;
  while (i < n) {
    b = buf[i++];
    if (b === 10) break;
    const m = MUL[b];
    if (m === 0) { bad = 1; break; }
    acc = acc * m + ADD[b];
    len += LEN[b];
    if (len > 34) { bad = 1; break; }
    if (acc > 8e13) acc %= 97; // next step peaks at 8e15 < 2^53, still exact
  }
  if (bad) {
    answer(c0, c1, 0);
    const eol = buf.indexOf(10, i);
    i = eol === -1 ? n : eol + 1;
    continue;
  }
  if (len < 15) { answer(c0, c1, 0); continue; }
  // Fold the first four characters (moved to the end) into the number.
  acc %= 97;
  acc = acc * 100 + (c0 - 55);
  acc = acc * 100 + (c1 - 55);
  acc = acc * 10 + d2;
  acc = acc * 10 + d3;
  answer(c0, c1, acc % 97 === 1 ? 1 : 0);
}

writeFileSync(outDir + '/' + inName.slice(0, -3) + '.out', out.subarray(0, o));
