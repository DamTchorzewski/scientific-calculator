# Compute programmer mode on BigInt words with explicit wrap-around

Status: accepted
Date: 2026-12-14

## Context

Programmer mode works on fixed-size integers (8, 16, 32, 64 bits), signed or unsigned, in four bases, with bitwise
operators. JavaScript numbers lose precision above 2^53 and bitwise operators truncate to 32 bits.

## Decision

- A separate evaluator in the engine on **`BigInt`**, with its own tokenizer (numbers in the current base, `0x`,
  `0b`, `0o` prefixes, `AND OR XOR NOT NAND NOR` and `& | ^ ~ << >>`) and C-like precedence.
- Every intermediate result wraps to the word with `BigInt.asIntN` / `asUintN`; division truncates toward zero.
- HEX, OCT and BIN show the word's two's complement bits; DEC shows the signed or unsigned value.

## Consequences

- Exact 64-bit results; behaviour matches the Windows calculator's programmer mode.
- `^` means XOR here and power in the scientific modes; the keypad labels say which.

## Alternatives considered

- **Reusing the decimal evaluator**: no bitwise operators, no wrap-around.
- **Two 32-bit numbers per value**: error-prone, and `BigInt` is supported by every browser we target.
