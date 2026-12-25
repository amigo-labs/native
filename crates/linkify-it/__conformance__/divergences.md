# Divergences — linkify-it

> Differences from the `linkify-it` npm package. Each behavioural one has an `it.fails`
> test, so a fix shows up as a failing test here.

## Byte offsets instead of string indices

- **Input:** `Grüße: https://example.com`
- **Upstream:** `index` 7, `lastIndex` 26
- **@amigo-labs/linkify-it:** `index` 9, `lastIndex` 28
- **Why:** The core returns UTF-8 byte offsets, but JavaScript strings count UTF-16 units. **Bug**: slicing the text with these offsets is wrong as soon as any non-ASCII character precedes the link.
- **Workaround:** Slice `Buffer.from(text)` instead of the string, or use `text` from the match.

## `schema` is a kind, not a prefix

- **Input:** `https://example.com`, `bob@example.com`
- **Upstream:** `https:`, `mailto:`
- **@amigo-labs/linkify-it:** `url`, `email`
- **Why:** The core reports the link kind of the `linkify` crate.
- **Workaround:** Derive the prefix from `text`.

## Email `url` has no `mailto:`

- **Input:** `bob@example.com`
- **Upstream:** `mailto:bob@example.com`
- **@amigo-labs/linkify-it:** `bob@example.com`
- **Why:** The core copies `text` into `url`.
- **Workaround:** Prepend `mailto:` when `schema` is `email`.

## Explicit `mailto:` is not part of the match

- **Input:** `mailto:bob@example.com`
- **Upstream:** whole text
- **@amigo-labs/linkify-it:** `bob@example.com`
- **Why:** The `linkify` crate has no `mailto:` rule.

## Protocol-relative URLs are not found

- **Input:** `//example.com/x`
- **Upstream:** one match
- **@amigo-labs/linkify-it:** no match
- **Why:** The `linkify` crate requires a scheme.

## Unicode hostnames are not found

- **Input:** `https://пример.рф/путь`
- **Upstream:** one match
- **@amigo-labs/linkify-it:** no match
- **Why:** The `linkify` finder returns nothing for this input.

## URLs with credentials

- **Input:** `https://user:pw@example.com/`
- **Upstream:** `https://user`
- **@amigo-labs/linkify-it:** the whole URL
- **Why:** Upstream stops at the password; ours is the more useful result.
