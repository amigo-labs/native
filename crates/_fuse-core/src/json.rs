//! Key lookup in a JSON record, following `get` in fuse.js.

use serde_json::{Number, Value};

/// All texts at `path`. Arrays on the way are searched element by element.
pub fn texts_at(record: &Value, path: &[&str]) -> Vec<String> {
    let mut out = Vec::new();
    collect(record, path, false, &mut out);
    out
}

fn collect(value: &Value, path: &[&str], in_array: bool, out: &mut Vec<String>) {
    let Some((name, rest)) = path.split_first().filter(|(name, _)| !name.is_empty()) else {
        // Outside of an array only a string counts; numbers and booleans are
        // handled below, objects are not searchable.
        if in_array && !value.is_null() {
            out.push(to_js_string(value));
        } else if let Value::String(s) = value {
            out.push(s.clone());
        }
        return;
    };
    let next = match value {
        Value::Object(map) => map.get(*name),
        Value::Array(items) => name.parse::<usize>().ok().and_then(|i| items.get(i)),
        _ => None,
    };
    match next {
        None | Some(Value::Null) => {}
        Some(v @ (Value::String(_) | Value::Number(_) | Value::Bool(_))) if rest.is_empty() => {
            out.push(to_js_string(v));
        }
        Some(Value::Array(items)) => {
            for item in items {
                collect(item, rest, true, out);
            }
        }
        Some(v) => collect(v, rest, in_array, out),
    }
}

/// `String(value)`.
fn to_js_string(value: &Value) -> String {
    match value {
        Value::Null => "null".to_string(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => number_to_js_string(n),
        Value::String(s) => s.clone(),
        Value::Array(items) => items
            .iter()
            .map(|v| {
                if v.is_null() {
                    String::new()
                } else {
                    to_js_string(v)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_string(),
    }
}

fn number_to_js_string(n: &Number) -> String {
    let Some(f) = n.as_f64().filter(|_| n.is_f64()) else {
        return n.to_string();
    };
    let size = f.abs();
    if size >= 1e21 {
        format!("{f:e}").replace('e', "e+")
    } else if size != 0.0 && size < 1e-6 {
        format!("{f:e}")
    } else {
        f.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_read_like_in_javascript() {
        for (json, expected) in [
            ("1", "1"),
            ("1.0", "1"),
            ("0.5", "0.5"),
            ("1e21", "1e+21"),
            ("1e-7", "1e-7"),
        ] {
            let record: Value = serde_json::from_str(&format!("{{\"n\":{json}}}")).unwrap();
            assert_eq!(texts_at(&record, &["n"]), [expected]);
        }
    }
}
