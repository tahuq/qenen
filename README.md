# qenen

Lint-style guid map checks for UUIDs and IDs, implemented in TypeScript with zero dependencies.

Guid map checks for UUIDs and IDs (typescript, single file, no dependencies)


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about guid map
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/tahuq/qenen/releases) and [wiki](https://github.com/tahuq/qenen/wiki)

## The problem

What goes wrong in practice: byte order of UUIDs differs in some Microsoft formats; and separately, some systems store UUIDs with braces or without hyphens.

## Quick start

```sh
npx qenen sample.uuid
```

From code:

```ts
import { run } from "./index";

process.exitCode = run(["--stop", "sample.uuid"]);
```

Returns 0 if nothing was found, 1 if any check failed, 2 if the input could not be read.

## Checks

- The nil UUID (all zeros) often slips through validation.
- ULIDs use Crockford base32 and sort lexically by time.
- UUID version 7 is time-ordered, version 4 is random.

## Setup

```sh
npm install github:tahuq/qenen
```

Zero dependencies; requires Node 20 or newer.

## Command-line options

| Option | Effect |
|---|---|
| `--stop` | halt after the first failing check |
| `--from-stdin` | take input on standard input |
| `--json` | emit a JSON array of findings |
| `--apply` | write fixes to a new file |
| `--no-output` | only the exit status matters |

## Not supported

Regional variants are recognised but not normalised.

## Reporting issues

Open an issue with the smallest identifier that shows the problem.

## Reference

Byte order of UUIDs differs in some Microsoft formats. Some systems store UUIDs with braces or without hyphens. The nil UUID (all zeros) often slips through validation. ULIDs use Crockford base32 and sort lexically by time. UUID version 7 is time-ordered, version 4 is random. Uppercase and lowercase hex forms denote the same UUID.

## Example run

```
[OK] qenen identifier=1 byte order of UUIDs differs in some Microsoft formats
[OK] qenen identifier=2 some systems store UUIDs with braces or without hyphens
[WARN] qenen identifier=3 the nil UUID (all zeros) often slips through validation
[OK] qenen identifier=4 ULIDs use Crockford base32 and sort lexically by time
[FIXABLE] qenen identifier=5 UUID version 7 is time-ordered, version 4 is random
[FIXABLE] qenen identifier=6 uppercase and lowercase hex forms denote the same UUID
[FIXABLE] qenen identifier=7 byte order of UUIDs differs in some Microsoft formats
[WARN] qenen identifier=8 some systems store UUIDs with braces or without hyphens
[WARN] qenen identifier=9 the nil UUID (all zeros) often slips through validation
```

## How it is tested

Tests run every check against small inputs and compare the result with a golden file. Regressions get a new golden file.

## Principles

Everything is a command-line option. Fails closed; options open it up. Results on stdout, errors on stderr.

## Releases

- 0.1.0 published as a GitHub release.
