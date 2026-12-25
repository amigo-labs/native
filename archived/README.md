# Archived packages

Tombstones for packages whose deprecation window has closed. Source was
removed after the respective post-mortems landed — the git history still
has every line. Each directory here keeps only a `README.md` pointing to
the post-mortem, the perf-review, and the commit SHA of the last full
tree so the code can be restored if a future investigation needs it.

| Package | Tombstone | Last full-tree commit |
|---|---|---|
| `@amigo-labs/argon2` | [argon2/](argon2/) | `e739a2b` |
| `@amigo-labs/bcrypt` | [bcrypt/](bcrypt/) | `a261556` |
| `@amigo-labs/deep-equal` | [deep-equal/](deep-equal/) | `5b92e44` |
| `@amigo-labs/encoding` | [encoding/](encoding/) | `e739a2b` |
| `@amigo-labs/inflate` | [inflate/](inflate/) | `e739a2b` |
| `@amigo-labs/jwt` | [jwt/](jwt/) | `e739a2b` |
| `@amigo-labs/levenshtein` | [levenshtein/](levenshtein/) | `3a308be` |
| `@amigo-labs/linkify-it` | [linkify-it/](linkify-it/) | `e739a2b` |
| `@amigo-labs/nanoid` | [nanoid/](nanoid/) | `c95b3e6` |
| `@amigo-labs/pixelmatch` | [pixelmatch/](pixelmatch/) | `e739a2b` |
| `@amigo-labs/text-splitters` | [text-splitters/](text-splitters/) | `e739a2b` |
| `@amigo-labs/tiktoken` | [tiktoken/](tiktoken/) | `fa68ce5` |
| `@amigo-labs/tldts` | [tldts/](tldts/) | `e739a2b` |
| `@amigo-labs/typst` | [typst/](typst/) | `e739a2b` |
| `@amigo-labs/xml` | [xml/](xml/) | `cdade50` (never published) |
| `@amigo-labs/xxhash` | [xxhash/](xxhash/) | `e739a2b` |
| `@amigo-labs/zstd` | [zstd/](zstd/) | `e739a2b` |

Everything here is out of CI, out of the pnpm/cargo workspace, and out of
the bench surface. The npm packages remain at their last deprecated
release; nothing new ships from this tree.

For the why, see `docs/post-mortems/<pkg>.md` and `docs/perf-review/<pkg>.md`.
