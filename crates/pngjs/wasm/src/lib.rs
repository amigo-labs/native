use amigo_pngjs_core as core;
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DecodedPngJs {
    width: u32,
    height: u32,
    // A plain `Vec<u8>` would become an array of numbers, not a `Uint8Array`.
    #[serde(with = "serde_bytes")]
    data: Vec<u8>,
    depth: u32,
    color_type: String,
}

#[wasm_bindgen(js_name = "decodeRgba")]
pub fn decode_rgba(input: &[u8]) -> Result<JsValue, JsError> {
    let d = core::decode_rgba(input).map_err(|e| JsError::new(&e))?;
    let js = DecodedPngJs {
        width: d.width,
        height: d.height,
        data: d.rgba,
        depth: 8,
        color_type: "rgba".to_string(),
    };
    serde_wasm_bindgen::to_value(&js).map_err(|e| JsError::new(&e.to_string()))
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EncodeOptionsJs {
    deflate_level: Option<u32>,
}

#[wasm_bindgen(typescript_custom_section)]
const ENCODE_OPTIONS: &str = "export interface EncodeOptions { deflateLevel?: number }";

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "EncodeOptions")]
    pub type EncodeOptions;
}

#[wasm_bindgen(js_name = "encodeRgba")]
pub fn encode_rgba(
    pixels: &[u8],
    width: u32,
    height: u32,
    opts: Option<EncodeOptions>,
) -> Result<Vec<u8>, JsError> {
    let opts: EncodeOptionsJs = match opts {
        Some(o) => {
            serde_wasm_bindgen::from_value(o.into()).map_err(|e| JsError::new(&e.to_string()))?
        }
        None => EncodeOptionsJs::default(),
    };
    core::encode_rgba(pixels, width, height, opts.deflate_level).map_err(|e| JsError::new(&e))
}
