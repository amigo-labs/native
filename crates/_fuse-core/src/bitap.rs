//! Bitap search with the scoring of fuse.js (`src/search/bitap`, Apache-2.0):
//! `errors / pattern length + distance from the expected position / 100`,
//! where 0 is a perfect match.

const MAX_PATTERN: usize = 32;
const DISTANCE: f64 = 100.0;

/// For each UTF-16 unit, the bits of its positions in the pattern.
struct Alphabet {
    ascii: [u32; 128],
    other: Vec<(u16, u32)>,
}

impl Alphabet {
    fn new(pattern: &[u16]) -> Self {
        let mut alphabet = Self {
            ascii: [0; 128],
            other: Vec::new(),
        };
        for (i, &unit) in pattern.iter().enumerate() {
            let bit = 1 << (pattern.len() - i - 1);
            if let Some(mask) = alphabet.ascii.get_mut(unit as usize) {
                *mask |= bit;
            } else if let Some((_, mask)) = alphabet.other.iter_mut().find(|(u, _)| *u == unit) {
                *mask |= bit;
            } else {
                alphabet.other.push((unit, bit));
            }
        }
        alphabet
    }

    fn get(&self, unit: u16) -> u32 {
        match self.ascii.get(unit as usize) {
            Some(mask) => *mask,
            None => self
                .other
                .iter()
                .find(|(u, _)| *u == unit)
                .map_or(0, |(_, mask)| *mask),
        }
    }
}

struct Chunk {
    pattern: Vec<u16>,
    alphabet: Alphabet,
    /// Position in the query, and so the expected position in the text.
    start: usize,
}

pub struct Searcher {
    query: Vec<u16>,
    chunks: Vec<Chunk>,
    threshold: f64,
    bits: Vec<u32>,
    last_bits: Vec<u32>,
}

impl Searcher {
    /// `query` must not be empty. Longer ones are split into chunks of 32
    /// units; the last chunk overlaps so that it is full as well.
    pub fn new(query: Vec<u16>, threshold: f64) -> Self {
        let chunk = |start: usize, end: usize| Chunk {
            pattern: query[start..end].to_vec(),
            alphabet: Alphabet::new(&query[start..end]),
            start,
        };
        let len = query.len();
        let mut chunks: Vec<Chunk> = (0..len / MAX_PATTERN)
            .map(|i| chunk(i * MAX_PATTERN, (i + 1) * MAX_PATTERN))
            .collect();
        if !len.is_multiple_of(MAX_PATTERN) {
            chunks.push(chunk(len.saturating_sub(MAX_PATTERN), len));
        }
        Self {
            query,
            chunks,
            threshold,
            bits: Vec::new(),
            last_bits: Vec::new(),
        }
    }

    /// The score of the best match in `text`, or `None` if there is no match.
    pub fn score(&mut self, text: &[u16]) -> Option<f64> {
        if self.query == text {
            return Some(0.0);
        }
        let mut total = 0.0;
        let mut any = false;
        for chunk in &self.chunks {
            let (is_match, score) = search(
                text,
                chunk,
                self.threshold,
                &mut self.bits,
                &mut self.last_bits,
            );
            any |= is_match;
            total += score;
        }
        any.then(|| total / self.chunks.len() as f64)
    }
}

fn find(text: &[u16], pattern: &[u16], from: usize) -> Option<usize> {
    let (first, rest) = pattern.split_first()?;
    let last = text.len().checked_sub(pattern.len())?;
    (from..=last).find(|&i| text[i] == *first && text[i + 1..].starts_with(rest))
}

fn search(
    text: &[u16],
    chunk: &Chunk,
    mut threshold: f64,
    bits: &mut Vec<u32>,
    last_bits: &mut Vec<u32>,
) -> (bool, f64) {
    let len = chunk.pattern.len();
    let expected = chunk.start.min(text.len());
    let score_at = |errors: usize, location: usize| {
        errors as f64 / len as f64 + expected.abs_diff(location) as f64 / DISTANCE
    };

    // Exact occurrences lower the threshold before the fuzzy search starts.
    let mut from = expected;
    while let Some(index) = find(text, &chunk.pattern, from) {
        threshold = threshold.min(score_at(0, index));
        from = index + len;
    }

    let mut is_match = false;
    let mut score = 1.0;
    let mut radius = len + text.len();
    let full_match = 1u32 << (len - 1);
    let size = text.len() + len + 2;
    last_bits.clear();
    last_bits.resize(size, 0);

    for errors in 0..len {
        // Binary search: how far from the expected position can a match with
        // this many errors still be good enough?
        let mut low = 0;
        let mut mid = radius;
        while low < mid {
            if score_at(errors, expected + mid) <= threshold {
                low = mid;
            } else {
                radius = mid;
            }
            mid = low + (radius - low) / 2;
        }
        radius = mid;

        let mut start = (expected + 1).saturating_sub(mid).max(1);
        let finish = (expected + mid).min(text.len()) + len;
        bits.clear();
        bits.resize(size, 0);
        bits[finish + 1] = ((1u64 << errors) - 1) as u32;

        let mut j = finish;
        while j >= start {
            let location = j - 1;
            let char_match = text
                .get(location)
                .map_or(0, |unit| chunk.alphabet.get(*unit));
            let mut row = ((bits[j + 1] << 1) | 1) & char_match;
            if errors > 0 {
                row |= ((last_bits[j + 1] | last_bits[j]) << 1) | 1 | last_bits[j + 1];
            }
            bits[j] = row;
            if row & full_match != 0 {
                score = score_at(errors, location);
                if score <= threshold {
                    threshold = score;
                    is_match = true;
                    if location <= expected {
                        break;
                    }
                    start = (2 * expected).saturating_sub(location).max(1);
                }
            }
            j -= 1;
        }

        if score_at(errors + 1, expected) > threshold {
            break;
        }
        std::mem::swap(bits, last_bits);
    }
    (is_match, score.max(0.001))
}
