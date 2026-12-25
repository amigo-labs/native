//! Fuzzy search with the matching and scoring of fuse.js 7 (default options):
//! the same records in the same order with the same scores. Internal-only
//! crate; the napi and WASM bindings wrap the `Fuse` struct with their
//! respective FFI surface.

mod bitap;
mod json;

use bitap::Searcher;
use serde_json::Value;

#[derive(Default, Debug, Clone)]
pub struct FuseOptions {
    pub keys: Vec<(String, f64)>,
    pub threshold: Option<f64>,
    pub default_limit: Option<u32>,
}

#[derive(Debug, Clone)]
pub struct FuseResult {
    pub ref_index: u32,
    pub score: f64,
}

/// One searchable text of a record.
struct Text {
    /// Lowercased UTF-16, because fuse.js measures distances in UTF-16 units.
    units: Vec<u16>,
    /// Exponent for the match score: key weight times field-length norm.
    exponent: f64,
    /// The text belongs to a key. fuse.js scores exact matches differently there.
    keyed: bool,
}

pub struct Fuse {
    records: Vec<Vec<Text>>,
    threshold: f64,
    default_limit: Option<u32>,
}

/// What `String.prototype.trim` removes.
fn is_js_space(c: char) -> bool {
    (c.is_whitespace() && c != '\u{85}') || c == '\u{feff}'
}

fn is_blank(s: &str) -> bool {
    s.chars().all(is_js_space)
}

fn lower(s: &str) -> Vec<u16> {
    s.to_lowercase().encode_utf16().collect()
}

/// Matches in long fields count less: `1 / sqrt(words)` with three decimals.
fn field_norm(text: &str) -> f64 {
    let words = text
        .split(|c| matches!(c, '\t'..='\r' | ' ' | '\u{a0}'))
        .filter(|w| !w.is_empty())
        .count()
        .max(1);
    (1000.0 / (words as f64).sqrt()).round() / 1000.0
}

fn index_text(text: &str, weight: Option<f64>) -> Option<Text> {
    (!is_blank(text)).then(|| Text {
        units: lower(text),
        exponent: weight.unwrap_or(1.0) * field_norm(text),
        keyed: weight.is_some(),
    })
}

impl Fuse {
    /// `records_json` holds one JSON value per record. Without keys, or if the
    /// first record is a JSON string, the records are searched as plain strings.
    pub fn new(records_json: Vec<String>, opts: FuseOptions) -> Result<Self, String> {
        if let Some((name, _)) = opts.keys.iter().find(|(_, weight)| *weight <= 0.0) {
            return Err(format!("weight of key '{name}' must be positive"));
        }
        let plain = opts.keys.is_empty()
            || records_json
                .first()
                .is_some_and(|r| serde_json::from_str::<String>(r).is_ok());

        let records = if plain {
            records_json
                .into_iter()
                .map(|record| {
                    let text = serde_json::from_str::<String>(&record).unwrap_or(record);
                    index_text(&text, None).into_iter().collect()
                })
                .collect()
        } else {
            let total: f64 = opts.keys.iter().map(|(_, weight)| weight).sum();
            let keys: Vec<(Vec<&str>, f64)> = opts
                .keys
                .iter()
                .map(|(name, weight)| (name.split('.').collect(), weight / total))
                .collect();
            records_json
                .iter()
                .map(|record| {
                    let value: Value = serde_json::from_str(record).unwrap_or(Value::Null);
                    keys.iter()
                        .flat_map(|(path, weight)| {
                            json::texts_at(&value, path)
                                .into_iter()
                                .filter_map(|text| index_text(&text, Some(*weight)))
                        })
                        .collect()
                })
                .collect()
        };
        Ok(Self {
            records,
            threshold: opts.threshold.unwrap_or(0.6),
            default_limit: opts.default_limit,
        })
    }

    pub fn search(&self, query: &str, limit: Option<u32>) -> Vec<FuseResult> {
        if is_blank(query) {
            return Vec::new();
        }
        let mut searcher = Searcher::new(lower(query), self.threshold);
        let mut hits: Vec<FuseResult> = Vec::new();
        for (index, texts) in self.records.iter().enumerate() {
            let mut matched = false;
            let mut score = 1.0;
            for text in texts {
                let Some(found) = searcher.score(&text.units) else {
                    continue;
                };
                matched = true;
                let base = if found == 0.0 && text.keyed {
                    f64::EPSILON
                } else {
                    found
                };
                score *= base.powf(text.exponent);
            }
            if matched {
                hits.push(FuseResult {
                    ref_index: index as u32,
                    score,
                });
            }
        }
        // Stable, so equal scores keep the record order.
        hits.sort_by(|a, b| a.score.total_cmp(&b.score));
        if let Some(limit) = limit.or(self.default_limit) {
            hits.truncate(limit as usize);
        }
        hits
    }

    pub fn size(&self) -> u32 {
        self.records.len() as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn found(records: &[&str], keys: &[&str], query: &str) -> Vec<u32> {
        let fuse = Fuse::new(
            records.iter().map(|r| r.to_string()).collect(),
            FuseOptions {
                keys: keys.iter().map(|k| (k.to_string(), 1.0)).collect(),
                ..Default::default()
            },
        )
        .unwrap();
        fuse.search(query, None)
            .iter()
            .map(|r| r.ref_index)
            .collect()
    }

    #[test]
    fn tolerates_typos() {
        let titles = [r#""Right Ho Jeeves""#, r#""Monster""#];
        for query in ["jeevez", "jeevess", "jeeevs", "jevees"] {
            assert_eq!(found(&titles, &[], query), [0], "{query}");
        }
    }

    #[test]
    fn follows_nested_keys_and_arrays() {
        let records = [
            r#"{"author":{"name":"Scalzi"},"tags":["war","space"]}"#,
            r#"{"author":{"name":"Hamilton"},"tags":[]}"#,
        ];
        assert_eq!(found(&records, &["author.name"], "scalzi"), [0]);
        assert_eq!(found(&records, &["tags"], "space"), [0]);
    }

    #[test]
    fn rejects_weights_that_are_not_positive() {
        let opts = FuseOptions {
            keys: vec![("a".into(), 0.0)],
            ..Default::default()
        };
        assert!(Fuse::new(Vec::new(), opts).is_err());
    }
}
