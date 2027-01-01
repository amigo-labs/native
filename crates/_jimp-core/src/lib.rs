//! Shared image-manipulation core for `@amigo-labs/jimp`. Operations
//! mutate an `image::RgbaImage` in place; bindings own the lifetime of
//! the image and translate FFI types to/from `RgbaImage` + `Vec<u8>`.

use std::io::Cursor;

use image::codecs::jpeg::JpegEncoder;

pub use image::RgbaImage;

/// The default of jimp.
const JPEG_QUALITY: u8 = 100;

pub fn from_buffer(input: &[u8]) -> Result<RgbaImage, String> {
    let img = image::load_from_memory(input).map_err(|e| format!("jimp decode: {e}"))?;
    Ok(img.to_rgba8())
}

/// 1 GiB of RGBA pixels.
const MAX_PIXELS: u64 = 1 << 28;

/// Refuses an image that does not fit in memory: a failed allocation ends the
/// process. `pixel_bytes` is what one pixel needs at the peak.
fn check_size(width: u32, height: u32, pixel_bytes: u64) -> Result<(), String> {
    let pixels = u64::from(width) * u64::from(height);
    let fits = pixels <= MAX_PIXELS
        && usize::try_from(pixels * pixel_bytes)
            .is_ok_and(|bytes| Vec::<u8>::new().try_reserve_exact(bytes).is_ok());
    if fits {
        Ok(())
    } else {
        Err(format!("image too large: {width} x {height}"))
    }
}

pub fn create(width: u32, height: u32, color: u32) -> Result<RgbaImage, String> {
    check_size(width, height, 4)?;
    let r = ((color >> 24) & 0xff) as u8;
    let g = ((color >> 16) & 0xff) as u8;
    let b = ((color >> 8) & 0xff) as u8;
    let a = (color & 0xff) as u8;
    let mut img = RgbaImage::new(width, height);
    for px in img.pixels_mut() {
        *px = image::Rgba([r, g, b, a]);
    }
    Ok(img)
}

pub fn resize(img: &RgbaImage, w: u32, h: u32) -> Result<RgbaImage, String> {
    // image-rs scales the height first, into pixels of four f32.
    check_size(img.width(), h, 16)?;
    check_size(w, h, 4)?;
    Ok(image::imageops::resize(
        img,
        w,
        h,
        image::imageops::FilterType::Triangle,
    ))
}

pub fn crop(img: &RgbaImage, x: u32, y: u32, w: u32, h: u32) -> Result<RgbaImage, String> {
    if x.saturating_add(w) > img.width() || y.saturating_add(h) > img.height() {
        return Err("crop region out of bounds".to_string());
    }
    Ok(image::imageops::crop_imm(img, x, y, w, h).to_image())
}

pub fn flip(img: &mut RgbaImage, horizontal: bool, vertical: bool) {
    if horizontal {
        image::imageops::flip_horizontal_in_place(img);
    }
    if vertical {
        image::imageops::flip_vertical_in_place(img);
    }
}

pub fn rotate(img: &RgbaImage, deg: i32) -> Result<RgbaImage, String> {
    let normalized = deg.rem_euclid(360);
    Ok(match normalized {
        0 => img.clone(),
        // Counter-clockwise like jimp; image-rs turns clockwise.
        90 => image::imageops::rotate270(img),
        180 => image::imageops::rotate180(img),
        270 => image::imageops::rotate90(img),
        _ => return Err("rotate() only supports multiples of 90°".to_string()),
    })
}

/// Rec. 709 luminance. Like in jimp, channel values are truncated, not rounded.
pub fn greyscale(img: &mut RgbaImage) {
    for px in img.pixels_mut() {
        let [r, g, b, _] = px.0.map(f64::from);
        let y = (0.2126 * r + 0.7152 * g + 0.0722 * b) as u8;
        px.0[..3].fill(y);
    }
}

pub fn invert(img: &mut RgbaImage) {
    for px in img.pixels_mut() {
        px[0] = 255 - px[0];
        px[1] = 255 - px[1];
        px[2] = 255 - px[2];
    }
}

fn map_colors(img: &mut RgbaImage, f: impl Fn(f64) -> f64) {
    // `as u8` truncates and saturates, and turns NaN into 0.
    let table: [u8; 256] = std::array::from_fn(|c| f(c as f64) as u8);
    for px in img.pixels_mut() {
        for c in &mut px.0[..3] {
            *c = table[*c as usize];
        }
    }
}

/// Multiplies the colour channels: 1 changes nothing, 0 gives black.
pub fn brightness(img: &mut RgbaImage, value: f64) {
    map_colors(img, |c| c * value);
}

/// `value` goes from -1 (grey) over 0 (no change) to 1 (only black and white).
pub fn contrast(img: &mut RgbaImage, value: f64) -> Result<(), String> {
    if !(-1.0..=1.0).contains(&value) {
        return Err("contrast must be a number between -1 and 1".to_string());
    }
    let factor = (value + 1.0) / (1.0 - value);
    map_colors(img, |c| (factor * (c - 127.0) + 127.0).floor());
    Ok(())
}

pub fn composite(dst: &mut RgbaImage, src: &RgbaImage, x: i64, y: i64) {
    image::imageops::overlay(dst, src, x, y);
}

pub fn encode(img: &RgbaImage, mime: &str) -> Result<Vec<u8>, String> {
    let mut out = Cursor::new(Vec::new());
    match mime {
        "image/png" => img.write_to(&mut out, image::ImageFormat::Png),
        "image/jpeg" | "image/jpg" => {
            // JPEG has no alpha channel; jimp drops it as well.
            let rgb: Vec<u8> = img.pixels().flat_map(|p| [p[0], p[1], p[2]]).collect();
            JpegEncoder::new_with_quality(&mut out, JPEG_QUALITY).encode(
                &rgb,
                img.width(),
                img.height(),
                image::ExtendedColorType::Rgb8,
            )
        }
        other => {
            return Err(format!(
                "only image/png and image/jpeg are supported (got: {other})"
            ));
        }
    }
    .map_err(|e| format!("jimp encode: {e}"))?;
    Ok(out.into_inner())
}
