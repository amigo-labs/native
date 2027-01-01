use html5ever::tendril::StrTendril;
use html5ever::tokenizer::states::RawKind;
use html5ever::tokenizer::{
    BufferQueue, TagKind, Token, TokenSink, TokenSinkResult, Tokenizer, TokenizerOpts,
};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;

use crate::SanitizeOptions;
use crate::rules::{Rules, escape_attr, escape_text, is_void};

/// DoS guards. Both can be overridden per-call via `SanitizeOptions`;
/// pass `0` to disable.
const DEFAULT_MAX_DEPTH: usize = 256;
const DEFAULT_MAX_INPUT_BYTES: usize = 5 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Tokenizer-based sanitization engine (fast path). Routes ~all real-world
// calls. Behaviour:
//   * `allowed_tags`: kept verbatim (after attr filtering).
//   * `clean_content_tags` (script/style): tag + its text content dropped.
//   * Everything else: tag dropped, text content preserved (unwrap).
//   * Comments stripped unless `strip_comments = false`.
//   * URL-bearing attrs validated against the scheme allowlist.
//   * `a[href]` gets `rel=<link_rel>` injected (default `noopener noreferrer`).
//
// Switches to SCRIPT_DATA / RAWTEXT only to drop a script or style element.
// Does NOT transition to foreign content or keep raw text — callers needing
// those route through `strict::sanitize_impl` instead.
// ---------------------------------------------------------------------------

#[derive(Clone, Copy, PartialEq, Eq)]
enum FrameKind {
    /// Tag survived the allowlist and was emitted; emit matching close tag.
    Emitted,
    /// Tag is in `clean_content_tags`; drop all descendants including text.
    DropContent,
    /// Tag is not allowed but not a content-drop tag; unwrap → content kept,
    /// no tags emitted.
    Unwrap,
}

struct Frame {
    name: String,
    kind: FrameKind,
}

struct SanitizingSink<'a> {
    rules: &'a Rules,
    out: RefCell<String>,
    stack: RefCell<Vec<Frame>>,
    /// Open frames per tag name. A stray end tag is recognised without a walk
    /// over the stack, which made `<x><x>…</y></y>…` quadratic.
    open: RefCell<HashMap<String, usize>>,
    /// Open `DropContent` frames.
    dropping: Cell<usize>,
    max_depth: usize,
}

impl<'a> SanitizingSink<'a> {
    fn is_dropping_content(&self) -> bool {
        self.dropping.get() > 0
    }

    fn open_frame(&self, name: String, kind: FrameKind) {
        if kind == FrameKind::DropContent {
            self.dropping.set(self.dropping.get() + 1);
        }
        *self.open.borrow_mut().entry(name.clone()).or_insert(0) += 1;
        self.stack.borrow_mut().push(Frame { name, kind });
    }

    /// Takes the innermost open `name` and everything opened after it off the
    /// stack, outermost first. Empty when no such tag is open.
    fn close_frames(&self, name: &str) -> Vec<Frame> {
        let mut open = self.open.borrow_mut();
        if open.get(name).is_none_or(|n| *n == 0) {
            return Vec::new();
        }
        let mut stack = self.stack.borrow_mut();
        let idx = stack
            .iter()
            .rposition(|f| f.name == name)
            .expect("an open tag is on the stack");
        let closed: Vec<Frame> = stack.drain(idx..).collect();
        for frame in &closed {
            *open.get_mut(&frame.name).expect("every frame is counted") -= 1;
            if frame.kind == FrameKind::DropContent {
                self.dropping.set(self.dropping.get() - 1);
            }
        }
        closed
    }
}

impl<'a> TokenSink for SanitizingSink<'a> {
    type Handle = ();

    fn process_token(&self, token: Token, _line: u64) -> TokenSinkResult<()> {
        match token {
            Token::CharacterTokens(s) => {
                if self.is_dropping_content() {
                    return TokenSinkResult::Continue;
                }
                let mut out = self.out.borrow_mut();
                escape_text(&s, &mut out);
            }
            Token::TagToken(tag) => {
                let name = tag.name.to_string();
                if tag.kind == TagKind::StartTag {
                    // Nested start tags inside a DropContent frame are
                    // skipped but still tracked for matching end tags when
                    // the tag is non-void.
                    if self.is_dropping_content() {
                        if !is_void(&name) && !tag.self_closing {
                            self.open_frame(name, FrameKind::DropContent);
                        }
                        return TokenSinkResult::Continue;
                    }

                    if self.rules.is_drop_content_tag(&name) {
                        if is_void(&name) || tag.self_closing {
                            return TokenSinkResult::Continue;
                        }
                        // The content is not markup: `i<n` in a script would
                        // open a tag that swallows `</script>` and all text
                        // after it.
                        let raw = match name.as_str() {
                            "script" => Some(RawKind::ScriptData),
                            "style" => Some(RawKind::Rawtext),
                            _ => None,
                        };
                        self.open_frame(name, FrameKind::DropContent);
                        return raw.map_or(TokenSinkResult::Continue, TokenSinkResult::RawData);
                    }

                    if !self.rules.is_allowed_tag(&name) {
                        if !is_void(&name) && !tag.self_closing {
                            self.open_frame(name, FrameKind::Unwrap);
                        }
                        return TokenSinkResult::Continue;
                    }

                    // Depth guard: once the frame stack hits `max_depth`, we
                    // unwrap any further start tags (keep their content, drop
                    // the tag) so deeply-nested input can't grow the stack
                    // without bound. The check sits AFTER the allowlist /
                    // drop-content branches so a deep `<script>` chain still
                    // gets its content stripped.
                    if self.max_depth > 0 && self.stack.borrow().len() >= self.max_depth {
                        if !is_void(&name) && !tag.self_closing {
                            self.open_frame(name, FrameKind::Unwrap);
                        }
                        return TokenSinkResult::Continue;
                    }

                    // Tag is allowed — emit with filtered attrs.
                    let mut out = self.out.borrow_mut();
                    out.push('<');
                    out.push_str(&name);

                    let mut emitted_rel = false;
                    let mut has_href = false;
                    for attr in &tag.attrs {
                        let attr_name = attr.name.local.to_string();
                        if !self.rules.is_allowed_attr(&name, &attr_name) {
                            continue;
                        }
                        if self.rules.is_url_attr(&name, &attr_name)
                            && !self.rules.scheme_allowed(&attr.value)
                        {
                            continue;
                        }
                        // Class filtering runs only when the caller
                        // configured `allowed_classes` for this tag; otherwise
                        // the `class` attribute passes through unchanged (its
                        // pass-through is already gated by `allowed_attributes`).
                        let filtered_value;
                        let value_ref: &str = if attr_name == "class"
                            && let Some(allowed) = self.rules.allowed_classes.get(&name)
                        {
                            filtered_value = attr
                                .value
                                .split_ascii_whitespace()
                                .filter(|c| allowed.contains(*c))
                                .collect::<Vec<_>>()
                                .join(" ");
                            if filtered_value.is_empty() {
                                continue;
                            }
                            &filtered_value
                        } else {
                            &attr.value
                        };

                        if attr_name == "href" {
                            has_href = true;
                        }
                        if attr_name == "rel" {
                            emitted_rel = true;
                        }

                        out.push(' ');
                        out.push_str(&attr_name);
                        out.push_str("=\"");
                        escape_attr(value_ref, &mut out);
                        out.push('"');
                    }

                    if name == "a"
                        && has_href
                        && !emitted_rel
                        && let Some(rel) = &self.rules.link_rel
                    {
                        out.push_str(" rel=\"");
                        escape_attr(rel, &mut out);
                        out.push('"');
                    }
                    out.push('>');
                    drop(out);

                    if !is_void(&name) && !tag.self_closing {
                        self.open_frame(name, FrameKind::Emitted);
                    }
                } else {
                    // End tag — close the matching frame and everything opened
                    // after it that was never closed; only what was emitted
                    // gets a close tag.
                    let mut out = self.out.borrow_mut();
                    for frame in self.close_frames(&name).into_iter().rev() {
                        if frame.kind == FrameKind::Emitted {
                            out.push_str("</");
                            out.push_str(&frame.name);
                            out.push('>');
                        }
                    }
                    // No matching open frame → drop the stray end tag.
                }
            }
            Token::CommentToken(s) => {
                if self.is_dropping_content() {
                    return TokenSinkResult::Continue;
                }
                if !self.rules.strip_comments {
                    let mut out = self.out.borrow_mut();
                    out.push_str("<!--");
                    out.push_str(&s);
                    out.push_str("-->");
                }
            }
            Token::DoctypeToken(_) => {
                // Doctypes are stripped — safe for fragment sanitization.
            }
            Token::NullCharacterToken => {
                if !self.is_dropping_content() {
                    self.out.borrow_mut().push('\u{FFFD}');
                }
            }
            Token::EOFToken | Token::ParseError(_) => {}
        }
        TokenSinkResult::Continue
    }
}

pub(crate) fn sanitize_impl(html: &str, options: &SanitizeOptions) -> String {
    let max_input_bytes = options
        .max_input_bytes
        .map(|n| if n == 0 { usize::MAX } else { n as usize })
        .unwrap_or(DEFAULT_MAX_INPUT_BYTES);
    let max_depth = options
        .max_depth
        .map(|n| n as usize)
        .unwrap_or(DEFAULT_MAX_DEPTH);

    if html.len() > max_input_bytes {
        // Oversized input is rejected outright rather than truncated mid-
        // tag (which would re-introduce the unbalanced-markup case the
        // implicit-close pass at the bottom of this function fixes).
        return String::new();
    }
    let rules = Rules::from_options(options);
    let sink = SanitizingSink {
        rules: &rules,
        out: RefCell::new(String::with_capacity(html.len())),
        stack: RefCell::new(Vec::new()),
        open: RefCell::new(HashMap::new()),
        dropping: Cell::new(0),
        max_depth,
    };
    let tokenizer = Tokenizer::new(sink, TokenizerOpts::default());
    let buffer = BufferQueue::default();
    buffer.push_back(StrTendril::from(html));
    let _ = tokenizer.feed(&buffer);
    tokenizer.end();

    // Implicitly close any still-open emitted frames so we never return
    // unbalanced markup.
    let mut out = tokenizer.sink.out.into_inner();
    let stack = tokenizer.sink.stack.into_inner();
    for frame in stack.into_iter().rev() {
        if frame.kind == FrameKind::Emitted {
            out.push_str("</");
            out.push_str(&frame.name);
            out.push('>');
        }
    }
    out
}
