//! SVG optimizer via a quick-xml event pipeline. Implements the
//! highest-impact subset of svgo's `preset-default` plugin list.
//! Plugins enabled by default: `removeComments`, `removeMetadata`,
//! `removeEditorsNSData`, `removeTitle`, `removeDesc`, `removeDoctype`,
//! `removeXMLProcInst`, `removeEmptyAttrs`, `removeEmptyText`,
//! `removeEmptyContainers`, `removeHiddenElems`, `removeUselessDefs`,
//! `cleanupNumericValues`, `cleanupAttrs`, `collapseGroups`,
//! `convertColors`, `collapseWhitespace`.
//!
//! Scope-cut: custom JS plugins are **not** exposed — each node visit
//! would cost a FFI crossing (the `ejs` trap documented in
//! `docs/perf-review/svgo.md`). Also out of scope: `convertPathData`,
//! `mergePaths`, `reusePaths` — deferred to v0.2.

use quick_xml::Reader;
use quick_xml::Writer;
use quick_xml::events::{BytesEnd, BytesStart, BytesText, Event};
use std::io::Cursor;

#[derive(Clone, Debug)]
pub struct SvgoConfig {
    pub remove_comments: Option<bool>,
    pub remove_metadata: Option<bool>,
    pub remove_title: Option<bool>,
    pub remove_desc: Option<bool>,
    pub remove_doctype: Option<bool>,
    pub remove_xml_proc_inst: Option<bool>,
    pub remove_editors_ns_data: Option<bool>,
    pub remove_empty_attrs: Option<bool>,
    pub remove_empty_text: Option<bool>,
    pub remove_empty_containers: Option<bool>,
    pub remove_hidden_elems: Option<bool>,
    pub remove_useless_defs: Option<bool>,
    pub cleanup_numeric_values: Option<bool>,
    pub cleanup_attrs: Option<bool>,
    pub collapse_groups: Option<bool>,
    pub convert_colors: Option<bool>,
    pub collapse_whitespace: Option<bool>,
    /// Decimal places kept by `cleanupNumericValues`. Default: 3.
    pub float_precision: Option<u32>,
    pub multipass: Option<bool>,
}

impl Default for SvgoConfig {
    fn default() -> Self {
        Self {
            remove_comments: Some(true),
            remove_metadata: Some(true),
            remove_title: Some(true),
            remove_desc: Some(true),
            remove_doctype: Some(true),
            remove_xml_proc_inst: Some(true),
            remove_editors_ns_data: Some(true),
            remove_empty_attrs: Some(true),
            remove_empty_text: Some(true),
            remove_empty_containers: Some(true),
            remove_hidden_elems: Some(true),
            remove_useless_defs: Some(true),
            cleanup_numeric_values: Some(true),
            cleanup_attrs: Some(true),
            collapse_groups: Some(true),
            convert_colors: Some(true),
            collapse_whitespace: Some(true),
            float_precision: Some(3),
            multipass: Some(false),
        }
    }
}

#[derive(Debug, Clone)]
pub struct SvgoResult {
    pub data: String,
    pub input_bytes: u32,
    pub output_bytes: u32,
    pub saved_percent: f64,
}

struct Resolved {
    remove_comments: bool,
    remove_metadata: bool,
    remove_title: bool,
    remove_desc: bool,
    remove_doctype: bool,
    remove_xml_proc_inst: bool,
    remove_editors_ns_data: bool,
    remove_empty_attrs: bool,
    remove_empty_text: bool,
    remove_empty_containers: bool,
    remove_hidden_elems: bool,
    remove_useless_defs: bool,
    cleanup_numeric_values: bool,
    cleanup_attrs: bool,
    collapse_groups: bool,
    convert_colors: bool,
    collapse_whitespace: bool,
    float_precision: u32,
}

fn or_default(opt: Option<bool>, default: bool) -> bool {
    opt.unwrap_or(default)
}

impl From<&SvgoConfig> for Resolved {
    fn from(c: &SvgoConfig) -> Self {
        Self {
            remove_comments: or_default(c.remove_comments, true),
            remove_metadata: or_default(c.remove_metadata, true),
            remove_title: or_default(c.remove_title, true),
            remove_desc: or_default(c.remove_desc, true),
            remove_doctype: or_default(c.remove_doctype, true),
            remove_xml_proc_inst: or_default(c.remove_xml_proc_inst, true),
            remove_editors_ns_data: or_default(c.remove_editors_ns_data, true),
            remove_empty_attrs: or_default(c.remove_empty_attrs, true),
            remove_empty_text: or_default(c.remove_empty_text, true),
            remove_empty_containers: or_default(c.remove_empty_containers, true),
            remove_hidden_elems: or_default(c.remove_hidden_elems, true),
            remove_useless_defs: or_default(c.remove_useless_defs, true),
            cleanup_numeric_values: or_default(c.cleanup_numeric_values, true),
            cleanup_attrs: or_default(c.cleanup_attrs, true),
            collapse_groups: or_default(c.collapse_groups, true),
            convert_colors: or_default(c.convert_colors, true),
            collapse_whitespace: or_default(c.collapse_whitespace, true),
            // An f64 has no more decimals, and `format!` panics above 65535.
            float_precision: c.float_precision.unwrap_or(3).min(15),
        }
    }
}

const EDITOR_NS_PREFIXES: &[&str] = &[
    "sodipodi:",
    "inkscape:",
    "sketch:",
    "adobe:",
    "illustrator:",
    "graph:",
];

const EDITOR_NS_DECLS: &[&str] = &["xmlns:sodipodi", "xmlns:inkscape", "xmlns:sketch"];

fn is_editor_ns_name(name: &[u8]) -> bool {
    let s = std::str::from_utf8(name).unwrap_or("");
    if EDITOR_NS_DECLS.contains(&s) {
        return true;
    }
    EDITOR_NS_PREFIXES.iter().any(|p| s.starts_with(p))
}

const CONTAINERS: &[&[u8]] = &[
    b"svg",
    b"g",
    b"defs",
    b"symbol",
    b"clipPath",
    b"mask",
    b"pattern",
    b"a",
    b"marker",
    b"switch",
];

fn is_container(name: &[u8]) -> bool {
    CONTAINERS.contains(&name)
}

/// Attributes that hold a name, a link or a version: `logo-1.50.png` and
/// `1.10` are not numbers.
const NOT_NUMERIC_ATTRS: &[&str] = &["id", "class", "href", "lang", "name", "style", "version"];

fn cleanup_numbers_in_attr(name: &str, value: &str, precision: u32) -> String {
    match name {
        "d" => cleanup_path(value, precision),
        "points" | "viewBox" => cleanup_number_str(value, |n| round(n, precision)),
        "transform" | "gradientTransform" | "patternTransform" => {
            cleanup_number_str(value, |n| round_significant(n, precision))
        }
        _ if NOT_NUMERIC_ATTRS.contains(&name)
            || name.contains(':')
            || name.starts_with("data-")
            || !is_number_list(value) =>
        {
            value.to_string()
        }
        _ => cleanup_number_str(value, |n| round(n, precision)),
    }
}

/// Numbers with an optional unit, separated by spaces or commas.
fn is_number_list(value: &str) -> bool {
    value
        .split(|c: char| c.is_ascii_whitespace() || c == ',')
        .filter(|item| !item.is_empty())
        .all(|item| {
            let number = item.trim_end_matches(|c: char| c.is_ascii_alphabetic() || c == '%');
            item.len() - number.len() <= 4 && number.parse::<f64>().is_ok()
        })
}

/// Path data without its arcs: the two flags of an arc may be written without
/// a separator (`a5 5 0 01.5.5`), so its digits are not simply numbers.
fn cleanup_path(d: &str, precision: u32) -> String {
    let mut out = String::with_capacity(d.len());
    let is_command = |c: char| c.is_ascii_alphabetic() && !matches!(c, 'e' | 'E');
    let mut rest = d;
    while !rest.is_empty() {
        let end = rest
            .char_indices()
            .skip(1)
            .find(|&(_, c)| is_command(c))
            .map_or(rest.len(), |(i, _)| i);
        let (segment, tail) = rest.split_at(end);
        if segment.starts_with(['a', 'A']) {
            out.push_str(segment);
        } else {
            out.push_str(&cleanup_number_str(segment, |n| round(n, precision)));
        }
        rest = tail;
    }
    out
}

fn cleanup_number_str(s: &str, format: impl Fn(f64) -> String) -> String {
    let mut out = String::with_capacity(s.len());
    let mut token = String::new();
    // The last number in `out` when nothing separates it from `token`: in
    // `1.5.5` the second dot starts the next number.
    let mut previous: Option<String> = None;
    let mut flush = |token: &mut String, out: &mut String, adjacent: bool| {
        if token.is_empty() {
            return;
        }
        let number = reformat_if_number(token, &format);
        if let Some(previous) = previous.take()
            && !(previous.contains('.') && number.starts_with('.'))
        {
            out.push(' ');
        }
        out.push_str(&number);
        previous = adjacent.then_some(number);
        token.clear();
    };
    for c in s.chars() {
        let has_digit = token.contains(|c: char| c.is_ascii_digit());
        if c == '.' && token.contains('.') {
            flush(&mut token, &mut out, true);
            token.push(c);
        } else if c.is_ascii_digit()
            || c == '.'
            || (matches!(c, '-' | '+') && token.is_empty())
            || (matches!(c, 'e' | 'E') && has_digit)
        {
            token.push(c);
        } else {
            flush(&mut token, &mut out, false);
            out.push(c);
        }
    }
    flush(&mut token, &mut out, false);
    out
}

fn round(n: f64, precision: u32) -> String {
    let factor = 10f64.powi(precision as i32);
    let rounded = (n * factor).round() / factor;
    let formatted = format!("{:.*}", precision as usize, rounded);
    if !formatted.contains('.') {
        return formatted;
    }
    let trimmed = formatted.trim_end_matches('0').trim_end_matches('.');
    if trimmed.is_empty() || trimmed == "-" {
        "0".to_string()
    } else {
        trimmed.to_string()
    }
}

/// Keeps `precision` significant digits of a number below 1. A factor that is
/// rounded to 0 makes the picture disappear.
fn round_significant(n: f64, precision: u32) -> String {
    let leading_zeros = if n != 0.0 && n.abs() < 1.0 {
        (-n.abs().log10().floor() - 1.0) as u32
    } else {
        0
    };
    round(n, (precision + leading_zeros).min(15))
}

fn reformat_if_number(token: &str, format: impl Fn(f64) -> String) -> String {
    if !token.contains('.') {
        return token.to_string();
    }
    let Ok(n) = token.parse::<f64>() else {
        return token.to_string();
    };
    let number = format(n);
    match number.strip_prefix('0') {
        // `.5` does not get longer.
        Some(short) if token.starts_with('.') && short.starts_with('.') => short.to_string(),
        _ => number,
    }
}

const NAMED_COLORS: &[(&str, &str)] = &[
    ("black", "#000"),
    ("white", "#fff"),
    ("red", "#f00"),
    ("green", "#008000"),
    ("blue", "#00f"),
    ("yellow", "#ff0"),
    ("cyan", "#0ff"),
    ("magenta", "#f0f"),
    ("silver", "#c0c0c0"),
    ("gray", "#808080"),
    ("grey", "#808080"),
    ("maroon", "#800000"),
    ("olive", "#808000"),
    ("purple", "#800080"),
    ("teal", "#008080"),
    ("navy", "#000080"),
    ("orange", "#ffa500"),
    ("pink", "#ffc0cb"),
];

fn convert_color(v: &str) -> String {
    let trimmed = v.trim();
    let lower = trimmed.to_ascii_lowercase();
    for (name, hex) in NAMED_COLORS {
        if lower == *name {
            return hex.to_string();
        }
    }
    if let Some(inner) = lower.strip_prefix("rgb(").and_then(|s| s.strip_suffix(')')) {
        let parts: Vec<_> = inner.split(',').map(|s| s.trim()).collect();
        if parts.len() == 3
            && let (Ok(r), Ok(g), Ok(b)) = (
                parts[0].parse::<i32>(),
                parts[1].parse::<i32>(),
                parts[2].parse::<i32>(),
            )
        {
            let [r, g, b] = [r, g, b].map(|c| c.clamp(0, 255));
            let hex = format!("#{r:02x}{g:02x}{b:02x}");
            return shorten_hex(&hex);
        }
    }
    if lower.starts_with('#') {
        return shorten_hex(&lower);
    }
    v.to_string()
}

fn shorten_hex(hex: &str) -> String {
    if hex.len() == 7 {
        let bytes = hex.as_bytes();
        if bytes[1] == bytes[2] && bytes[3] == bytes[4] && bytes[5] == bytes[6] {
            return format!(
                "#{}{}{}",
                bytes[1] as char, bytes[3] as char, bytes[5] as char
            );
        }
    }
    hex.to_string()
}

const COLOR_ATTRS: &[&str] = &["fill", "stroke", "stop-color", "color", "flood-color"];

fn is_hidden(attrs: &[(Vec<u8>, Vec<u8>)], children: &[Node]) -> bool {
    for (k, v) in attrs {
        let kn = std::str::from_utf8(k).unwrap_or("");
        let vn = std::str::from_utf8(v).unwrap_or("").trim();
        if kn == "display" && vn == "none" {
            return true;
        }
        if kn == "visibility" && vn == "hidden" && !has_visible_descendant(children) {
            return true;
        }
    }
    false
}

/// A child can turn the inherited `visibility: hidden` off again.
fn has_visible_descendant(nodes: &[Node]) -> bool {
    nodes.iter().any(|n| match n {
        Node::Element {
            attrs, children, ..
        } => {
            attrs.iter().any(|(k, v)| {
                (k == b"visibility" && v != b"hidden" && v != b"inherit")
                    || (k == b"style" && v.windows(10).any(|w| w == b"visibility"))
            }) || has_visible_descendant(children)
        }
        _ => false,
    })
}

fn collect_attrs(e: &BytesStart<'_>) -> Vec<(Vec<u8>, Vec<u8>)> {
    let mut out = Vec::new();
    for a in e.attributes().flatten() {
        out.push((a.key.as_ref().to_vec(), a.value.into_owned()));
    }
    out
}

fn transform_attrs(attrs: Vec<(Vec<u8>, Vec<u8>)>, cfg: &Resolved) -> Vec<(Vec<u8>, Vec<u8>)> {
    attrs
        .into_iter()
        .filter_map(|(k, v)| {
            if cfg.remove_editors_ns_data && is_editor_ns_name(&k) {
                return None;
            }
            let mut val = v;
            if cfg.cleanup_attrs
                && let Ok(s) = std::str::from_utf8(&val)
            {
                let collapsed = collapse_whitespace_in_attr(s);
                val = collapsed.into_bytes();
            }
            if cfg.remove_empty_attrs && val.is_empty() {
                return None;
            }
            if cfg.cleanup_numeric_values
                && let Ok(kn) = std::str::from_utf8(&k)
                && let Ok(s) = std::str::from_utf8(&val)
            {
                val = cleanup_numbers_in_attr(kn, s, cfg.float_precision).into_bytes();
            }
            if cfg.convert_colors
                && let Ok(kn) = std::str::from_utf8(&k)
                && COLOR_ATTRS.contains(&kn)
                && let Ok(s) = std::str::from_utf8(&val)
            {
                val = convert_color(s).into_bytes();
            }
            Some((k, val))
        })
        .collect()
}

fn collapse_whitespace_in_attr(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut prev_ws = false;
    for c in s.trim().chars() {
        if c.is_ascii_whitespace() {
            if !prev_ws {
                out.push(' ');
                prev_ws = true;
            }
        } else {
            out.push(c);
            prev_ws = false;
        }
    }
    out
}

/// The values are still escaped as in the source; only a `"` from a value in
/// single quotes needs escaping now.
fn start_tag<'a>(name: &'a [u8], attrs: &[(Vec<u8>, Vec<u8>)]) -> BytesStart<'a> {
    let mut el = BytesStart::new(std::str::from_utf8(name).unwrap_or(""));
    for (k, v) in attrs {
        let value = String::from_utf8_lossy(v).replace('"', "&quot;");
        el.push_attribute((k.as_slice(), value.as_bytes()));
    }
    el
}

// Intermediate node tree — we need a tree to do containment-aware
// passes (removeEmptyContainers, collapseGroups, removeUselessDefs).
#[derive(Debug)]
enum Node {
    Element {
        name: Vec<u8>,
        attrs: Vec<(Vec<u8>, Vec<u8>)>,
        children: Vec<Node>,
        empty: bool, // self-closing in the source
    },
    Text(String),
    CData(Vec<u8>),
    Comment(Vec<u8>),
    Decl(Vec<u8>),
    PI(Vec<u8>),
    DocType(Vec<u8>),
    GeneralRef(Vec<u8>),
}

/// The passes below are recursive, and an overflow of the call stack ends the
/// whole process.
const MAX_DEPTH: usize = 512;

/// `None` when the input is not well-formed or nested too deep.
fn parse(svg: &str) -> Option<Vec<Node>> {
    struct Open {
        name: Vec<u8>,
        attrs: Vec<(Vec<u8>, Vec<u8>)>,
        children: Vec<Node>,
    }
    fn push(open: &mut [Open], out: &mut Vec<Node>, node: Node) {
        open.last_mut()
            .map_or(out, |parent| &mut parent.children)
            .push(node);
    }

    let mut reader = Reader::from_str(svg);
    let mut out = Vec::new();
    let mut open: Vec<Open> = Vec::new();
    loop {
        match reader.read_event().ok()? {
            Event::Eof => break,
            Event::Start(e) => {
                if open.len() == MAX_DEPTH {
                    return None;
                }
                open.push(Open {
                    name: e.name().as_ref().to_vec(),
                    attrs: collect_attrs(&e),
                    children: Vec::new(),
                });
            }
            Event::End(_) => {
                let Open {
                    name,
                    attrs,
                    children,
                } = open.pop()?;
                let node = Node::Element {
                    name,
                    attrs,
                    children,
                    empty: false,
                };
                push(&mut open, &mut out, node);
            }
            Event::Empty(e) => {
                let name = e.name().as_ref().to_vec();
                let attrs = collect_attrs(&e);
                push(
                    &mut open,
                    &mut out,
                    Node::Element {
                        name,
                        attrs,
                        children: Vec::new(),
                        empty: true,
                    },
                );
            }
            Event::Text(t) => {
                push(
                    &mut open,
                    &mut out,
                    Node::Text(std::str::from_utf8(t.as_ref()).unwrap_or("").to_string()),
                );
            }
            Event::CData(c) => {
                push(&mut open, &mut out, Node::CData(c.as_ref().to_vec()));
            }
            Event::Comment(c) => {
                push(&mut open, &mut out, Node::Comment(c.as_ref().to_vec()));
            }
            Event::Decl(d) => {
                push(&mut open, &mut out, Node::Decl(d.as_ref().to_vec()));
            }
            Event::PI(p) => {
                push(&mut open, &mut out, Node::PI(p.as_ref().to_vec()));
            }
            Event::DocType(d) => {
                push(&mut open, &mut out, Node::DocType(d.as_ref().to_vec()));
            }
            Event::GeneralRef(r) => {
                push(&mut open, &mut out, Node::GeneralRef(r.as_ref().to_vec()));
            }
        }
    }
    open.is_empty().then_some(out)
}

/// Whitespace in these elements is part of the text.
const TEXT_ELEMENTS: &[&str] = &["text", "title", "desc", "foreignObject"];

/// Trims the text between elements. An entity is a node of its own, so the
/// space next to one is inside the text.
fn trim_between_elements(nodes: &mut Vec<Node>) {
    let is_ref: Vec<bool> = nodes
        .iter()
        .map(|n| matches!(n, Node::GeneralRef(_)))
        .collect();
    for (i, node) in nodes.iter_mut().enumerate() {
        if let Node::Text(s) = node {
            if i == 0 || !is_ref[i - 1] {
                *s = s.trim_start().to_string();
            }
            if !is_ref.get(i + 1).is_some_and(|r| *r) {
                *s = s.trim_end().to_string();
            }
        }
    }
    nodes.retain(|n| !matches!(n, Node::Text(s) if s.is_empty()));
}

fn transform(mut nodes: Vec<Node>, cfg: &Resolved, in_text: bool) -> Vec<Node> {
    if cfg.collapse_whitespace && !in_text {
        trim_between_elements(&mut nodes);
    }
    let mut out: Vec<Node> = Vec::with_capacity(nodes.len());
    for n in nodes {
        match n {
            Node::Comment(_) if cfg.remove_comments => {}
            Node::DocType(_) if cfg.remove_doctype => {}
            Node::Decl(_) if cfg.remove_xml_proc_inst => {}
            Node::PI(p)
                if cfg.remove_xml_proc_inst
                    && std::str::from_utf8(&p).is_ok_and(|s| s.starts_with("xml")) => {}
            Node::Text(s) if cfg.remove_empty_text && !in_text && s.trim().is_empty() => {}
            Node::Element {
                name,
                attrs,
                children,
                empty,
            } => {
                let name_str = std::str::from_utf8(&name).unwrap_or("");
                if cfg.remove_metadata && name_str == "metadata" {
                    continue;
                }
                if cfg.remove_title && name_str == "title" {
                    continue;
                }
                if cfg.remove_desc && name_str == "desc" {
                    continue;
                }
                if cfg.remove_hidden_elems && is_hidden(&attrs, &children) {
                    continue;
                }
                let new_attrs = transform_attrs(attrs, cfg);
                let new_children =
                    transform(children, cfg, in_text || TEXT_ELEMENTS.contains(&name_str));

                if cfg.remove_useless_defs && name_str == "defs" && new_children.is_empty() {
                    continue;
                }
                if cfg.remove_empty_containers
                    && is_container(&name)
                    && name_str != "svg"
                    && new_children.is_empty()
                    && !has_meaningful_attrs(&new_attrs)
                {
                    continue;
                }

                // collapseGroups: <g> with no attributes and a single
                // child element collapses to the child.
                if cfg.collapse_groups
                    && name_str == "g"
                    && new_attrs.is_empty()
                    && new_children.len() == 1
                    && matches!(&new_children[0], Node::Element { .. })
                {
                    out.extend(new_children);
                    continue;
                }

                out.push(Node::Element {
                    name,
                    attrs: new_attrs,
                    children: new_children,
                    empty,
                });
            }
            other => out.push(other),
        }
    }
    out
}

fn has_meaningful_attrs(attrs: &[(Vec<u8>, Vec<u8>)]) -> bool {
    attrs.iter().any(|(k, _)| {
        let s = std::str::from_utf8(k).unwrap_or("");
        s == "id" || s == "class" || s == "style"
    })
}

fn serialize(nodes: &[Node]) -> String {
    let mut writer = Writer::new(Cursor::new(Vec::new()));
    for n in nodes {
        serialize_node(&mut writer, n);
    }
    let bytes = writer.into_inner().into_inner();
    String::from_utf8(bytes).unwrap_or_default()
}

fn serialize_node(w: &mut Writer<Cursor<Vec<u8>>>, n: &Node) {
    match n {
        Node::Element {
            name,
            attrs,
            children,
            empty: _,
        } => {
            if children.is_empty() {
                w.write_event(Event::Empty(start_tag(name, attrs))).ok();
            } else {
                w.write_event(Event::Start(start_tag(name, attrs))).ok();
                for c in children {
                    serialize_node(w, c);
                }
                let end = BytesEnd::new(std::str::from_utf8(name).unwrap_or("").to_string());
                w.write_event(Event::End(end)).ok();
            }
        }
        Node::Text(s) => {
            w.write_event(Event::Text(BytesText::new(s))).ok();
        }
        Node::CData(bs) => {
            let s = std::str::from_utf8(bs).unwrap_or("");
            w.write_event(Event::CData(quick_xml::events::BytesCData::new(s)))
                .ok();
        }
        Node::Comment(bs) => {
            let s = std::str::from_utf8(bs).unwrap_or("");
            w.write_event(Event::Comment(BytesText::from_escaped(s)))
                .ok();
        }
        Node::Decl(bs) => {
            let s = std::str::from_utf8(bs).unwrap_or("");
            w.write_event(Event::PI(quick_xml::events::BytesPI::new(s)))
                .ok();
        }
        Node::PI(bs) => {
            let s = std::str::from_utf8(bs).unwrap_or("");
            w.write_event(Event::PI(quick_xml::events::BytesPI::new(s)))
                .ok();
        }
        Node::DocType(bs) => {
            let s = std::str::from_utf8(bs).unwrap_or("");
            w.write_event(Event::DocType(BytesText::from_escaped(s)))
                .ok();
        }
        Node::GeneralRef(bs) => {
            let s = std::str::from_utf8(bs).unwrap_or("");
            w.write_event(Event::GeneralRef(quick_xml::events::BytesRef::new(s)))
                .ok();
        }
    }
}

fn optimize_pass(svg: &str, cfg: &Resolved) -> Option<String> {
    let nodes = parse(svg)?;
    Some(serialize(&transform(nodes, cfg, false)))
}

/// Input that is not well-formed or nested too deep comes back unchanged.
pub fn optimize(svg: &str, config: &SvgoConfig) -> SvgoResult {
    let resolved: Resolved = config.into();
    let input_bytes = svg.len() as u32;

    let mut data = optimize_pass(svg, &resolved).unwrap_or_else(|| svg.to_string());
    if config.multipass.unwrap_or(false) {
        for _ in 0..4 {
            let Some(next) = optimize_pass(&data, &resolved) else {
                break;
            };
            if next.len() >= data.len() {
                break;
            }
            data = next;
        }
    }

    let output_bytes = data.len() as u32;
    let saved_percent = if input_bytes == 0 {
        0.0
    } else {
        100.0 * (input_bytes as f64 - output_bytes as f64) / input_bytes as f64
    };
    SvgoResult {
        data,
        input_bytes,
        output_bytes,
        saved_percent,
    }
}

pub fn optimize_many(svgs: &[String], config: &SvgoConfig) -> Vec<SvgoResult> {
    svgs.iter().map(|s| optimize(s, config)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn opt(s: &str) -> SvgoResult {
        optimize(s, &SvgoConfig::default())
    }

    #[test]
    fn removes_comments() {
        let res = opt("<svg><!-- comment --><rect/></svg>");
        assert!(!res.data.contains("comment"));
    }

    #[test]
    fn removes_metadata_title_desc() {
        let res = opt("<svg><title>X</title><desc>d</desc><metadata>m</metadata><rect/></svg>");
        assert!(!res.data.contains("title"));
        assert!(!res.data.contains("metadata"));
        assert!(!res.data.contains("desc"));
    }

    #[test]
    fn strips_empty_attrs() {
        let res = opt("<svg><rect id=\"\" width=\"10\"/></svg>");
        assert!(!res.data.contains("id="));
        assert!(res.data.contains("width"));
    }

    #[test]
    fn cleanup_numbers() {
        let res = opt("<svg><rect width=\"10.123456\" height=\"5.000000\"/></svg>");
        assert!(res.data.contains("10.123"));
        assert!(res.data.contains("\"5\""));
    }

    #[test]
    fn removes_hidden() {
        let res = opt("<svg><rect display=\"none\" width=\"10\"/><circle r=\"5\"/></svg>");
        assert!(!res.data.contains("rect"));
        assert!(res.data.contains("circle"));
    }

    #[test]
    fn converts_named_colors() {
        let res = opt("<svg><rect fill=\"black\" stroke=\"white\"/></svg>");
        assert!(res.data.contains("#000"));
        assert!(res.data.contains("#fff"));
    }

    #[test]
    fn converts_rgb_to_hex() {
        let res = opt("<svg><rect fill=\"rgb(255, 0, 0)\"/></svg>");
        assert!(res.data.contains("#f00"));
    }

    #[test]
    fn removes_useless_defs() {
        let res = opt("<svg><defs></defs><rect/></svg>");
        assert!(!res.data.contains("defs"));
    }

    #[test]
    fn collapses_groups() {
        let res = opt("<svg><g><rect width=\"10\"/></g></svg>");
        assert!(!res.data.contains("<g>"));
        assert!(res.data.contains("rect"));
    }

    #[test]
    fn removes_editor_ns() {
        let res =
            opt("<svg xmlns:sodipodi=\"x\"><rect sodipodi:nodetypes=\"cc\" width=\"10\"/></svg>");
        assert!(!res.data.contains("sodipodi"));
    }

    #[test]
    fn reports_savings() {
        let res =
            opt("<svg>    <!-- comment -->  <rect width=\"1.000000\" fill=\"black\"/>  </svg>");
        assert!(res.saved_percent > 0.0);
    }

    #[test]
    fn preserves_svg_root_even_if_empty() {
        let res = opt("<svg></svg>");
        assert!(res.data.contains("svg"));
    }

    #[test]
    fn batch_optimize() {
        let svgs = vec![
            "<svg><rect/></svg>".to_string(),
            "<svg><!-- x --><circle/></svg>".to_string(),
        ];
        let results = optimize_many(&svgs, &SvgoConfig::default());
        assert_eq!(results.len(), 2);
        assert!(!results[1].data.contains("x"));
    }
}
