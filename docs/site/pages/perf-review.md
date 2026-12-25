A package stays only if it is clearly faster than the best alternative. Each one is measured against it and reviewed, and the result is public, including when it is bad.

## The rule

In December 2026 all packages were measured again. Those whose native build was less than 1.5 times as fast as the fastest alternative (median over all scenarios) were archived. The current numbers are on the [benchmarks page](../benchmarks/).

## The verdicts

| Verdict | Meaning |
|:---|:---|
| 🟢 Green | At least 2× as fast as the best JavaScript alternative on medium and large inputs, and never slower on the smallest realistic one. |
| 🟡 Yellow | Mixed results, or only slightly faster. An optimization decides whether it becomes Green or Red. |
| 🔴 Red | Mostly slower than the alternative. It is retired unless a rewrite changes that. |
| ⚫ Black | Native code cannot win here, usually because the JavaScript version is already cheap enough. |

A verdict is from the day of its review, so the benchmarks can be newer. Each package on the [benchmarks page](../benchmarks/) links to its review.

## Archived packages

Archived packages stay installable from npm but get no more updates. The [archive](https://github.com/amigo-labs/native/tree/main/archived) names a replacement for each one, and the [post-mortems](https://github.com/amigo-labs/native/tree/main/docs/post-mortems) say what was measured and why it did not work out.

The [review history](https://github.com/amigo-labs/native/blob/main/docs/perf-review.md) covers the first packages and their optimizations.
