# Bulk IBAN Checksum Validator (Node)

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/anjayammar74-ship-it/makefun-u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/anjayammar74-ship-it/makefun-u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Bounty page: https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9


Entry for the make.fun bounty "Fastest Bulk IBAN Checksum Validator in
Node" ($2, free entry, top 3 paid).

`main.ts` (Node 22, standard library only) reads the single
`/input/<id>.in` file and writes `/output/<id>.out`, one answer per
input line: `<CC> VALID`, `<CC> INVALID`, or `XX INVALID` when the line
has fewer than two leading ASCII letters after spaces are stripped and
the line is upper-cased. An IBAN is valid iff its compact length is
15–34, it matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and the ISO 13616
mod-97 check (first four characters moved to the end, A–Z replaced by
10–35) is congruent to 1 mod 97. No country list or per-country length
is checked.

## How it is fast

- One pass over the raw input bytes; no string splitting, no regex, no
  BigInt.
- Spaces are skipped and `a-z` upper-cased as bytes are consumed.
- The body loop is table-driven: per byte, `acc = acc * MUL[b] + ADD[b]`
  with a compact-length table alongside; a space is the identity entry,
  so it needs no branch.
- The mod-97 remainder is reduced lazily, only once the running value
  passes 8e13 (the next step peaks below 2^53, so double arithmetic
  stays exact).
- Lines that are already decided (bad leading letters, bad check
  digits, illegal character, over-long) jump to the next LF with
  `Buffer.indexOf` instead of scanning the rest of the line.
- Answers are written byte by byte into one preallocated buffer.

## Verification (local, 19 Dec 2026)

- All three public examples from the official kit (level 211),
  including the 95,189-line practice test, reproduced byte-for-byte.
- 60,006-line fuzz against an independent BigInt oracle (valid IBANs,
  single mutations, junk, empty/space-only lines, punctuation and
  non-ASCII inside): 0 mismatches.
- 951,890 lines (practice ×10) in one file: output byte-identical to
  the reference ×10.
