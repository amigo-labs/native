# Divergences — tldts

> Differences from the `tldts` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## `@` outside the authority changes the host

- **Input:** `https://example.com/a@b.com`
- **Upstream:** `example.com`
- **@amigo-labs/tldts:** `b.com`
- **Why:** The core strips user info up to the last `@` before it cuts off the path. **Bug, security-relevant**: an attacker-controlled path decides the reported domain, so do not use the result for allow-lists on full URLs.
- **Workaround:** Pass `new URL(input).hostname`.

## Private suffixes are always applied

- **Input:** `foo.github.io`
- **Upstream:** domain `github.io`, suffix `io`
- **@amigo-labs/tldts:** domain `foo.github.io`, suffix `github.io`
- **Why:** `allowPrivateDomains` is accepted but ignored; ours behaves as if it were `true`.

## `isPrivate` is never true

- **Input:** `foo.github.io` with `allowPrivateDomains: true`
- **Upstream:** `isPrivate: true`, `isIcann: false`
- **@amigo-labs/tldts:** `isPrivate: false`, `isIcann: true`
- **Why:** The core hard-codes `isPrivate`.

## Trailing dot

- **Input:** `example.com.`
- **Upstream:** `example.com`
- **@amigo-labs/tldts:** `example.com.`
- **Why:** The core does not normalise fully qualified names.
- **Workaround:** Strip the dot first.

## IPv6

- **Input:** `http://[::1]:80/`, `::1`
- **Upstream:** hostname `::1`, `isIp: true`
- **@amigo-labs/tldts:** hostname `[::1]`; the bare address is not recognised as an IP
- **Why:** The core keeps the brackets, and cuts a bare address at its last colon.
- **Workaround:** Pass IPv6 addresses in brackets.

## Unicode hostnames

- **Input:** `münchen.de`
- **Upstream:** `münchen.de`
- **@amigo-labs/tldts:** `xn--mnchen-3ya.de`
- **Why:** The core converts to ASCII before the lookup.

## Invalid hostnames are accepted

- **Input:** `a..b.com`, `-bad-.com`
- **Upstream:** `null`
- **@amigo-labs/tldts:** a parsed result
- **Why:** The core does not validate labels.

## Absent values

- **Input:** `com`
- **Upstream:** `domain: null`
- **@amigo-labs/tldts:** `domain` is missing
- **Why:** napi-rs omits empty optional fields. `isIcann` and `isPrivate` are `false` where upstream reports `null`.
