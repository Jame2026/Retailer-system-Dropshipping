//! Port of `server/utils/totp.ts` (RFC 6238, SHA-1, 6 digits, 30s step).
//!
//! Output must be byte-identical to the Node implementation: existing TOTP
//! secrets in the database are verified by both servers during the migration.

use hmac::{Hmac, Mac};
use rand::RngCore;
use sha1::Sha1;

type HmacSha1 = Hmac<Sha1>;

const B32_ALPHABET: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

pub fn base32_encode(bytes: &[u8]) -> String {
    let mut out = String::with_capacity((bytes.len() * 8).div_ceil(5));
    let mut buffer: u32 = 0;
    let mut bits: u32 = 0;

    for &byte in bytes {
        buffer = (buffer << 8) | byte as u32;
        bits += 8;
        while bits >= 5 {
            let index = ((buffer >> (bits - 5)) & 31) as usize;
            out.push(B32_ALPHABET[index] as char);
            bits -= 5;
        }
        // Keep only the unconsumed low bits so the shift above cannot overflow.
        buffer &= if bits == 0 { 0 } else { (1u32 << bits) - 1 };
    }

    if bits > 0 {
        let index = ((buffer << (5 - bits)) & 31) as usize;
        out.push(B32_ALPHABET[index] as char);
    }

    out
}

pub fn base32_decode(input: &str) -> Result<Vec<u8>, String> {
    let cleaned: String = input
        .trim_end_matches('=')
        .chars()
        .filter(|ch| !ch.is_whitespace())
        .map(|ch| ch.to_ascii_uppercase())
        .collect();

    let mut buffer: u32 = 0;
    let mut bits: u32 = 0;
    let mut bytes = Vec::with_capacity(cleaned.len() * 5 / 8);

    for ch in cleaned.chars() {
        let index = B32_ALPHABET
            .iter()
            .position(|&candidate| candidate as char == ch)
            .ok_or_else(|| format!("Invalid base32 character: {ch}"))?;

        buffer = (buffer << 5) | index as u32;
        bits += 5;
        if bits >= 8 {
            bytes.push(((buffer >> (bits - 8)) & 0xff) as u8);
            bits -= 8;
        }
        // Keep only the unconsumed low bits so the shift above cannot overflow.
        buffer &= if bits == 0 { 0 } else { (1u32 << bits) - 1 };
    }

    Ok(bytes)
}

pub fn generate_totp_secret() -> String {
    let mut seed = [0u8; 20];
    rand::thread_rng().fill_bytes(&mut seed);
    base32_encode(&seed)
}

pub fn hotp(secret: &[u8], counter: u64, digits: u32) -> String {
    let mut mac = HmacSha1::new_from_slice(secret).expect("HMAC accepts any key length");
    mac.update(&counter.to_be_bytes());
    let mac_bytes = mac.finalize().into_bytes();

    let offset = (mac_bytes[mac_bytes.len() - 1] & 0x0f) as usize;
    let binary = ((mac_bytes[offset] as u32 & 0x7f) << 24)
        | ((mac_bytes[offset + 1] as u32) << 16)
        | ((mac_bytes[offset + 2] as u32) << 8)
        | (mac_bytes[offset + 3] as u32);

    let modulus = 10u32.pow(digits);
    format!("{:0width$}", binary % modulus, width = digits as usize)
}

#[derive(Debug, Clone, Copy)]
pub struct TotpOptions {
    pub step: u64,
    pub digits: u32,
    pub window: u64,
    /// Unix timestamp in milliseconds. Defaults to now.
    pub timestamp_ms: Option<i64>,
}

impl Default for TotpOptions {
    fn default() -> Self {
        Self {
            step: 30,
            digits: 6,
            window: 1,
            timestamp_ms: None,
        }
    }
}

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

pub fn totp(secret_base32: &str, options: TotpOptions) -> Result<String, String> {
    let timestamp = options.timestamp_ms.unwrap_or_else(now_ms);
    let counter = (timestamp / 1000 / options.step as i64) as u64;
    let secret = base32_decode(secret_base32)?;
    Ok(hotp(&secret, counter, options.digits))
}

pub fn verify_totp(secret_base32: &str, token: &str, options: TotpOptions) -> bool {
    if token.is_empty()
        || token.len() != options.digits as usize
        || !token.chars().all(|ch| ch.is_ascii_digit())
    {
        return false;
    }

    let Ok(secret) = base32_decode(secret_base32) else {
        return false;
    };

    let timestamp = options.timestamp_ms.unwrap_or_else(now_ms);
    let counter = (timestamp / 1000 / options.step as i64) as u64;
    let window = options.window as i64;

    for offset in -window..=window {
        let candidate_counter = counter as i64 + offset;
        if candidate_counter < 0 {
            continue;
        }
        let expected = hotp(&secret, candidate_counter as u64, options.digits);
        if constant_time_eq(expected.as_bytes(), token.as_bytes()) {
            return true;
        }
    }

    false
}

fn constant_time_eq(left: &[u8], right: &[u8]) -> bool {
    if left.len() != right.len() {
        return false;
    }
    let mut diff = 0u8;
    for (a, b) in left.iter().zip(right) {
        diff |= a ^ b;
    }
    diff == 0
}

/// Builds the `otpauth://` URI used by authenticator apps. Query parameters are
/// emitted in the same order as the Node `URLSearchParams` version.
pub fn otpauth_uri(secret: &str, account: &str, issuer: &str, step: u64, digits: u32) -> String {
    let label = encode_uri_component(&format!("{issuer}:{account}"));
    let query = format!(
        "secret={}&issuer={}&algorithm=SHA1&digits={}&period={}",
        form_encode(secret),
        form_encode(issuer),
        digits,
        step
    );
    format!("otpauth://totp/{label}?{query}")
}

/// `encodeURIComponent` semantics (%20 for spaces).
fn encode_uri_component(value: &str) -> String {
    urlencoding::encode(value).into_owned()
}

/// `URLSearchParams` semantics (+ for spaces).
fn form_encode(value: &str) -> String {
    urlencoding::encode(value).replace("%20", "+")
}

#[cfg(test)]
mod tests {
    use super::*;

    // RFC 6238 appendix B vectors use an ASCII secret; these mirror the Node
    // tests in server/tests/totp.test.ts.
    #[test]
    fn base32_round_trips() {
        let bytes = b"12345678901234567890";
        let encoded = base32_encode(bytes);
        assert_eq!(encoded, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
        assert_eq!(base32_decode(&encoded).unwrap(), bytes.to_vec());
    }

    #[test]
    fn base32_padding_and_spaces_are_ignored() {
        assert_eq!(
            base32_decode("GEZD GNBV").unwrap(),
            base32_decode("GEZDGNBV").unwrap()
        );
        assert_eq!(base32_decode("MY======").unwrap(), b"f".to_vec());
    }

    #[test]
    fn hotp_matches_rfc4226_vectors() {
        let secret = b"12345678901234567890";
        let expected = [
            "755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583",
            "399871", "520489",
        ];
        for (counter, code) in expected.iter().enumerate() {
            assert_eq!(&hotp(secret, counter as u64, 6), code, "counter {counter}");
        }
    }

    #[test]
    fn totp_verifies_within_window() {
        let secret = base32_encode(b"12345678901234567890");
        // 2026-11-18T00:00:00Z. Expected code cross-checked against the Node
        // implementation (`server/utils/totp.ts`) — see test below.
        let timestamp_ms = 1_794_960_000_000i64;
        let options = TotpOptions {
            timestamp_ms: Some(timestamp_ms),
            ..Default::default()
        };
        let code = totp(&secret, options).unwrap();
        assert_eq!(code, "954994");
        assert!(verify_totp(&secret, &code, options));

        // One step later is still inside the default window of 1.
        let next = TotpOptions {
            timestamp_ms: Some(timestamp_ms + 30_000),
            ..Default::default()
        };
        assert!(verify_totp(&secret, &code, next));

        // Three steps later is outside the window.
        let far = TotpOptions {
            timestamp_ms: Some(timestamp_ms + 90_000),
            ..Default::default()
        };
        assert!(!verify_totp(&secret, &code, far));
    }

    #[test]
    fn rejects_non_numeric_and_wrong_length() {
        let secret = base32_encode(b"12345678901234567890");
        assert!(!verify_totp(&secret, "abcdef", TotpOptions::default()));
        assert!(!verify_totp(&secret, "12345", TotpOptions::default()));
        assert!(!verify_totp(&secret, "", TotpOptions::default()));
    }

    #[test]
    fn otpauth_uri_shape() {
        let uri = otpauth_uri(
            "GEZDGNBVGY3TQOJQ",
            "admin@example.com",
            "Retailer Dropshipping Admin",
            30,
            6,
        );
        assert!(uri
            .starts_with("otpauth://totp/Retailer%20Dropshipping%20Admin%3Aadmin%40example.com?"));
        assert!(uri.contains("issuer=Retailer+Dropshipping+Admin"));
        assert!(uri.contains("algorithm=SHA1"));
        assert!(uri.contains("digits=6"));
        assert!(uri.contains("period=30"));
    }

    #[test]
    fn generated_secret_is_32_chars() {
        let secret = generate_totp_secret();
        assert_eq!(secret.len(), 32);
        assert!(secret.chars().all(|ch| B32_ALPHABET.contains(&(ch as u8))));
    }
}
