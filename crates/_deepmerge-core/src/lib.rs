//! Shared deep-merge logic used by @amigo-labs/deepmerge (napi and WASM
//! bindings). Internal-only crate (not published to npm).
//!
//! JSON-safe deep merge. Arrays are concatenated by default. Rich types
//! (Date, RegExp, Map, Set, Function) must be handled by the JavaScript
//! wrapper since they're not serialisable.

use serde_json::{Map as JsonMap, Value};

const FORBIDDEN: &[&str] = &["__proto__", "constructor", "prototype"];

/// Merges `source` into `target`. Keys that reach a prototype are left out at
/// every depth, of both: setting `__proto__` on the result object changes its
/// prototype.
pub fn merge(target: Value, source: Value, array_merge: &str) -> Value {
    merge_clean(without_forbidden(target), source, array_merge)
}

fn without_forbidden(value: Value) -> Value {
    match value {
        Value::Object(map) => Value::Object(
            map.into_iter()
                .filter(|(k, _)| !FORBIDDEN.contains(&k.as_str()))
                .map(|(k, v)| (k, without_forbidden(v)))
                .collect(),
        ),
        Value::Array(items) => Value::Array(items.into_iter().map(without_forbidden).collect()),
        other => other,
    }
}

/// `merge` for a target that is already free of the forbidden keys.
fn merge_clean(target: Value, source: Value, array_merge: &str) -> Value {
    match (target, source) {
        (Value::Object(mut t), Value::Object(s)) => {
            for (k, sv) in s {
                if FORBIDDEN.contains(&k.as_str()) {
                    continue;
                }
                match t.remove(&k) {
                    Some(tv) => {
                        t.insert(k, merge_clean(tv, sv, array_merge));
                    }
                    None => {
                        t.insert(k, without_forbidden(sv));
                    }
                }
            }
            Value::Object(t)
        }
        (Value::Array(mut t), Value::Array(s)) => match array_merge {
            "overwrite" => without_forbidden(Value::Array(s)),
            _ => {
                t.extend(s.into_iter().map(without_forbidden));
                Value::Array(t)
            }
        },
        (_, s) => without_forbidden(s),
    }
}

pub fn merge_all(values: Vec<Value>, array_merge: &str) -> Value {
    let mut iter = values.into_iter();
    let mut acc = without_forbidden(iter.next().unwrap_or(Value::Object(JsonMap::new())));
    for v in iter {
        acc = merge_clean(acc, v, array_merge);
    }
    acc
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn simple_merge() {
        let a = json!({"a": 1, "b": 2});
        let b = json!({"b": 3, "c": 4});
        assert_eq!(merge(a, b, "concat"), json!({"a": 1, "b": 3, "c": 4}));
    }

    #[test]
    fn deep_merge() {
        let a = json!({"x": {"a": 1}});
        let b = json!({"x": {"b": 2}});
        assert_eq!(merge(a, b, "concat"), json!({"x": {"a": 1, "b": 2}}));
    }

    #[test]
    fn arrays_concat_by_default() {
        let a = json!({"l": [1, 2]});
        let b = json!({"l": [3, 4]});
        assert_eq!(merge(a, b, "concat"), json!({"l": [1, 2, 3, 4]}));
    }

    #[test]
    fn arrays_overwrite_option() {
        let a = json!({"l": [1, 2]});
        let b = json!({"l": [3, 4]});
        assert_eq!(merge(a, b, "overwrite"), json!({"l": [3, 4]}));
    }

    #[test]
    fn source_wins_for_primitive() {
        let a = json!({"x": 1});
        let b = json!({"x": 2});
        assert_eq!(merge(a, b, "concat"), json!({"x": 2}));
    }

    #[test]
    fn rejects_prototype_pollution() {
        let a = json!({"x": 1});
        let b = json!({"__proto__": {"polluted": true}, "constructor": {"bad": true}, "prototype": {"bad": true}});
        let out = merge(a, b, "concat");
        assert!(out.get("__proto__").is_none());
        assert!(out.get("constructor").is_none());
        assert!(out.get("prototype").is_none());
    }
}
