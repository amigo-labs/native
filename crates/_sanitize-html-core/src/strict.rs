use std::borrow::Cow;

use html5ever::driver::ParseOpts;
use html5ever::interface::QualName;
use html5ever::tendril::TendrilSink;
use html5ever::tree_builder::TreeBuilderOpts;
use html5ever::{local_name, ns, parse_fragment};
use markup5ever::interface::Attribute;
use markup5ever_rcdom::{Handle, NodeData, RcDom};

use crate::SanitizeOptions;
use crate::rules::{Rules, escape_attr, escape_text, is_raw_text_element, is_void};

// ---------------------------------------------------------------------------
// Strict sanitization engine. Runs html5ever's full parser
// (`parse_fragment` + TreeBuilder → RcDom) so the tokenizer correctly
// transitions through SCRIPT_DATA, RAWTEXT, and foreign-content (SVG /
// MathML) states. Slower than the tokenizer-only fast path; the compat
// layer routes to this only when a caller needs the state-machine-driven
// behaviour (script/style in allowedTags, SVG tags, or
// `parser.lowerCase*: false`).
// ---------------------------------------------------------------------------

/// Render an attribute name with its namespace prefix restored
/// (`xmlns:xlink`, `xlink:href`). html5ever stores the prefix and local
/// parts separately; the HTML5 serialiser glues them back together.
/// html5ever also emits an empty `Some("")` prefix for attributes like
/// `xmlns=` (no real prefix); treat those as prefix-less so we don't
/// output `:xmlns`.
fn attr_full_name<'a>(attr: &'a Attribute) -> Cow<'a, str> {
    match &attr.name.prefix {
        Some(prefix) if !prefix.is_empty() => Cow::Owned(format!("{}:{}", prefix, attr.name.local)),
        _ => Cow::Borrowed(attr.name.local.as_ref()),
    }
}

/// Tag / attribute name used for both allowlist matching and output
/// emission. We do NOT lowercase here: html5ever already lowercases HTML
/// tag names during tokenisation, but preserves the source case for
/// foreign-content elements (SVG / MathML). The compat layer lowercases
/// the user's allowlist before dispatch when `lowerCaseTags` is on, so
/// exact-string matching is correct here either way — and keeping source
/// case lets us emit `<linearGradient>` verbatim, which the SVG test
/// requires.
fn element_name(qn: &QualName) -> &str {
    qn.local.as_ref()
}

enum Step {
    Node {
        node: Handle,
        dropping: bool,
        raw_text: bool,
    },
    Close(String),
}

fn push_children(steps: &mut Vec<Step>, node: &Handle, dropping: bool, raw_text: bool) {
    for child in node.children.borrow().iter().rev() {
        steps.push(Step::Node {
            node: child.clone(),
            dropping,
            raw_text,
        });
    }
}

/// Emits the tree below `root`. The open work is a list on the heap, not the
/// call stack: the depth comes from the input, and an overflow of the call
/// stack ends the whole process.
fn walk(root: &Handle, rules: &Rules, out: &mut String) {
    let mut steps = Vec::new();
    push_children(&mut steps, root, false, false);
    while let Some(step) = steps.pop() {
        let (node, dropping, raw_text) = match step {
            Step::Close(tag) => {
                out.push_str("</");
                out.push_str(&tag);
                out.push('>');
                continue;
            }
            Step::Node {
                node,
                dropping,
                raw_text,
            } => (node, dropping, raw_text),
        };
        match &node.data {
            NodeData::Document
            | NodeData::ProcessingInstruction { .. }
            | NodeData::Doctype { .. } => push_children(&mut steps, &node, dropping, raw_text),
            NodeData::Text { contents } => {
                if dropping {
                    continue;
                }
                if raw_text {
                    out.push_str(&contents.borrow());
                } else {
                    escape_text(&contents.borrow(), out);
                }
            }
            NodeData::Comment { contents } => {
                if !dropping && !rules.strip_comments {
                    out.push_str("<!--");
                    out.push_str(contents);
                    out.push_str("-->");
                }
            }
            NodeData::Element { name, attrs, .. } => {
                let tag = element_name(name);
                if dropping || rules.is_drop_content_tag(tag) {
                    push_children(&mut steps, &node, true, raw_text);
                } else if !rules.is_allowed_tag(tag) {
                    // Includes the <tbody> html5ever inserts around the <tr>
                    // children of a <table>: upstream's htmlparser2 does not,
                    // so unless it is allowed the output matches upstream.
                    push_children(&mut steps, &node, false, raw_text);
                } else {
                    emit_open_tag(name, &attrs.borrow(), rules, out);
                    if !is_void(tag) {
                        steps.push(Step::Close(tag.to_string()));
                        push_children(&mut steps, &node, false, is_raw_text_element(tag));
                    }
                }
            }
        }
    }
}

fn emit_open_tag(name: &QualName, attrs: &[Attribute], rules: &Rules, out: &mut String) {
    let tag = element_name(name);

    out.push('<');
    out.push_str(tag);

    let mut emitted_rel = false;
    let mut has_href = false;
    for attr in attrs {
        let full = attr_full_name(attr);
        if !rules.is_allowed_attr(tag, &full) {
            continue;
        }
        if rules.is_url_attr(tag, &full) && !rules.scheme_allowed(&attr.value) {
            continue;
        }
        let filtered_value;
        let value_ref: &str = if full == "class"
            && let Some(allowed) = rules.allowed_classes.get(tag)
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

        if full == "href" {
            has_href = true;
        }
        if full == "rel" {
            emitted_rel = true;
        }

        out.push(' ');
        out.push_str(&full);
        out.push_str("=\"");
        escape_attr(value_ref, out);
        out.push('"');
    }

    if tag == "a"
        && has_href
        && !emitted_rel
        && let Some(rel) = &rules.link_rel
    {
        out.push_str(" rel=\"");
        escape_attr(rel, out);
        out.push('"');
    }
    out.push('>');
}

/// Same DoS guard as the fast path. See `v2::DEFAULT_MAX_INPUT_BYTES`.
const DEFAULT_MAX_INPUT_BYTES: usize = 5 * 1024 * 1024;

pub(crate) fn sanitize_impl(html: &str, options: &SanitizeOptions) -> String {
    let max_input_bytes = options
        .max_input_bytes
        .map(|n| if n == 0 { usize::MAX } else { n as usize })
        .unwrap_or(DEFAULT_MAX_INPUT_BYTES);

    if html.len() > max_input_bytes {
        return String::new();
    }
    let rules = Rules::from_options(options);

    let opts = ParseOpts {
        tree_builder: TreeBuilderOpts {
            drop_doctype: true,
            ..Default::default()
        },
        ..Default::default()
    };

    // `<body>` context drives the parser's "in body" insertion mode, which
    // is the right starting state for sanitizing a fragment that will be
    // inserted into a document body. The TreeBuilder handles the SCRIPT_DATA
    // / RAWTEXT / foreign-content transitions from there.
    let context = QualName::new(None, ns!(html), local_name!("body"));
    let dom = parse_fragment(RcDom::default(), opts, context, vec![], false).one(html);

    // `parse_fragment` wraps the parsed fragment inside a synthetic <html>
    // root; the fragment nodes are that root's children.
    let mut out = String::with_capacity(64);
    let doc_children = dom.document.children.borrow();
    for wrapper in doc_children.iter() {
        walk(wrapper, &rules, &mut out);
    }
    out
}
