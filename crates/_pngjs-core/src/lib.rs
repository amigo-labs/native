//! Shared PNG decode/encode via the image-rs `png` crate. Internal-only
//! crate; the napi and WASM bindings wrap these functions in their
//! respective FFI types.

use std::io::Cursor;

#[derive(Debug, Clone)]
pub struct DecodedRgba {
    pub width: u32,
    pub height: u32,
    pub rgba: Vec<u8>,
}

/// Scales a big-endian 16-bit sample to 8 bits, rounding to nearest.
fn to_u8(sample: &[u8; 2]) -> u8 {
    ((u32::from(u16::from_be_bytes(*sample)) * 255 + 32_767) / 65_535) as u8
}

/// Decodes any PNG (all colour types and bit depths, interlaced or not) to
/// 8-bit RGBA.
pub fn decode_rgba(input: &[u8]) -> Result<DecodedRgba, String> {
    let mut decoder = png::Decoder::new(Cursor::new(input));
    // Palette → RGB, 1/2/4-bit greyscale → 8 bit, tRNS chunk → alpha channel.
    decoder.set_transformations(png::Transformations::EXPAND);
    let mut reader = decoder
        .read_info()
        .map_err(|e| format!("png decode: {e}"))?;
    let info = reader.info();
    let width = info.width;
    let height = info.height;
    // One transparent colour instead of an alpha channel: pngjs returns those
    // pixels as transparent black.
    let color_key = info.trns.is_some() && info.color_type != png::ColorType::Indexed;

    let buf_size = reader
        .output_buffer_size()
        .ok_or_else(|| "png decode: image too large".to_string())?;
    // Deflate shrinks by at most 1:1032, so more pixel data than that is a lie
    // in the header. Without the check a file of 100 bytes claims gigabytes,
    // and a failed allocation ends the process.
    if reader.info().raw_bytes() / 1032 > input.len() {
        return Err("png decode: image too large for its data".to_string());
    }
    let mut buf = Vec::new();
    buf.try_reserve_exact(buf_size)
        .map_err(|_| "png decode: image too large".to_string())?;
    buf.resize(buf_size, 0);
    let frame = reader
        .next_frame(&mut buf)
        .map_err(|e| format!("png next_frame: {e}"))?;
    buf.truncate(frame.buffer_size());
    if frame.bit_depth == png::BitDepth::Sixteen {
        buf = buf.as_chunks::<2>().0.iter().map(to_u8).collect();
    }

    let mut rgba: Vec<u8> = match frame.color_type {
        png::ColorType::Rgba => buf,
        png::ColorType::Rgb => {
            let mut out = Vec::with_capacity(buf.len() / 3 * 4);
            for px in buf.as_chunks::<3>().0 {
                out.extend_from_slice(&[px[0], px[1], px[2], 255]);
            }
            out
        }
        png::ColorType::Grayscale => {
            let mut out = Vec::with_capacity(buf.len() * 4);
            for &g in &buf {
                out.extend_from_slice(&[g, g, g, 255]);
            }
            out
        }
        png::ColorType::GrayscaleAlpha => {
            let mut out = Vec::with_capacity(buf.len() * 2);
            for px in buf.as_chunks::<2>().0 {
                out.extend_from_slice(&[px[0], px[0], px[0], px[1]]);
            }
            out
        }
        png::ColorType::Indexed => return Err("png decode: palette was not expanded".to_string()),
    };
    if color_key {
        for px in rgba.as_chunks_mut::<4>().0 {
            if px[3] == 0 {
                *px = [0; 4];
            }
        }
    }

    Ok(DecodedRgba {
        width,
        height,
        rgba,
    })
}

/// `deflate_level` goes from 0 (no compression) to 9 (smallest); the default is
/// a balanced level.
pub fn encode_rgba(
    pixels: &[u8],
    width: u32,
    height: u32,
    deflate_level: Option<u32>,
) -> Result<Vec<u8>, String> {
    let compression = match deflate_level {
        None => png::DeflateCompression::default(),
        Some(0) => png::DeflateCompression::NoCompression,
        Some(level @ 1..=9) => png::DeflateCompression::Level(level as u8),
        Some(level) => return Err(format!("deflateLevel must be 0 to 9 (got {level})")),
    };
    let expected = (width as usize)
        .checked_mul(height as usize)
        .and_then(|n| n.checked_mul(4))
        .ok_or_else(|| "width * height * 4 overflows usize".to_string())?;
    if pixels.len() != expected {
        return Err(format!(
            "pixel buffer must be width * height * 4 bytes ({} expected, got {})",
            expected,
            pixels.len()
        ));
    }

    let mut out: Vec<u8> = Vec::new();
    {
        let mut encoder = png::Encoder::new(&mut out, width, height);
        encoder.set_color(png::ColorType::Rgba);
        encoder.set_depth(png::BitDepth::Eight);
        encoder.set_deflate_compression(compression);
        let mut writer = encoder
            .write_header()
            .map_err(|e| format!("png encode header: {e}"))?;
        writer
            .write_image_data(pixels)
            .map_err(|e| format!("png encode body: {e}"))?;
    }
    Ok(out)
}
