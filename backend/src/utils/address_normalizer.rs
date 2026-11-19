//! Port of `server/utils/addressNormalizer.ts`.
//!
//! Validation messages are kept verbatim: the admin UI surfaces them directly.

use serde::{Deserialize, Serialize};

const US_STATES: [(&str, &str); 51] = [
    ("AL", "Alabama"),
    ("AK", "Alaska"),
    ("AZ", "Arizona"),
    ("AR", "Arkansas"),
    ("CA", "California"),
    ("CO", "Colorado"),
    ("CT", "Connecticut"),
    ("DE", "Delaware"),
    ("FL", "Florida"),
    ("GA", "Georgia"),
    ("HI", "Hawaii"),
    ("ID", "Idaho"),
    ("IL", "Illinois"),
    ("IN", "Indiana"),
    ("IA", "Iowa"),
    ("KS", "Kansas"),
    ("KY", "Kentucky"),
    ("LA", "Louisiana"),
    ("ME", "Maine"),
    ("MD", "Maryland"),
    ("MA", "Massachusetts"),
    ("MI", "Michigan"),
    ("MN", "Minnesota"),
    ("MS", "Mississippi"),
    ("MO", "Missouri"),
    ("MT", "Montana"),
    ("NE", "Nebraska"),
    ("NV", "Nevada"),
    ("NH", "New Hampshire"),
    ("NJ", "New Jersey"),
    ("NM", "New Mexico"),
    ("NY", "New York"),
    ("NC", "North Carolina"),
    ("ND", "North Dakota"),
    ("OH", "Ohio"),
    ("OK", "Oklahoma"),
    ("OR", "Oregon"),
    ("PA", "Pennsylvania"),
    ("RI", "Rhode Island"),
    ("SC", "South Carolina"),
    ("SD", "South Dakota"),
    ("TN", "Tennessee"),
    ("TX", "Texas"),
    ("UT", "Utah"),
    ("VT", "Vermont"),
    ("VA", "Virginia"),
    ("WA", "Washington"),
    ("WV", "West Virginia"),
    ("WI", "Wisconsin"),
    ("WY", "Wyoming"),
    ("DC", "District of Columbia"),
];

fn state_name_for_code(code: &str) -> Option<&'static str> {
    US_STATES
        .iter()
        .find(|(candidate, _)| *candidate == code)
        .map(|(_, name)| *name)
}

fn code_for_state_name(name_lower: &str) -> Option<&'static str> {
    US_STATES
        .iter()
        .find(|(_, state)| state.to_ascii_lowercase() == name_lower)
        .map(|(code, _)| *code)
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct RawAddress {
    pub name: Option<String>,
    pub address1: Option<String>,
    pub address2: Option<String>,
    pub city: Option<String>,
    pub province: Option<String>,
    pub province_code: Option<String>,
    pub zip: Option<String>,
    pub country: Option<String>,
    pub country_code: Option<String>,
    pub phone: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NormalizedAddress {
    pub name: String,
    pub address1: String,
    pub address2: Option<String>,
    pub city: String,
    pub state_code: String,
    pub state_name: String,
    pub zip_code: String,
    pub country: String,
    pub country_code: String,
    pub phone: String,
    pub is_valid: bool,
    pub validation_errors: Vec<String>,
}

fn trimmed(value: &Option<String>) -> &str {
    value.as_deref().map(str::trim).unwrap_or("")
}

/// Extracts the first 5-digit US ZIP group, like `/\b\d{5}\b/`.
fn extract_zip(raw_zip: &str) -> String {
    let bytes = raw_zip.as_bytes();
    let mut index = 0;

    while index + 5 <= bytes.len() {
        let window = &bytes[index..index + 5];
        let all_digits = window.iter().all(|byte| byte.is_ascii_digit());
        let starts_on_boundary =
            index == 0 || !(bytes[index - 1].is_ascii_alphanumeric() || bytes[index - 1] == b'_');
        let ends_on_boundary = index + 5 == bytes.len()
            || !(bytes[index + 5].is_ascii_alphanumeric() || bytes[index + 5] == b'_');

        if all_digits && starts_on_boundary && ends_on_boundary {
            return String::from_utf8_lossy(window).into_owned();
        }
        index += 1;
    }

    raw_zip.to_string()
}

pub fn normalize_address(raw: &RawAddress) -> NormalizedAddress {
    let mut errors = Vec::new();

    let name = trimmed(&raw.name).to_string();
    if name.is_empty() {
        errors.push("Recipient name is required".to_string());
    }

    let address1 = trimmed(&raw.address1).to_string();
    if address1.is_empty() {
        errors.push("Street address line 1 is required".to_string());
    }

    let address2 = raw
        .address2
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string);

    let city = trimmed(&raw.city).to_string();
    if city.is_empty() {
        errors.push("City is required".to_string());
    }

    let raw_zip = trimmed(&raw.zip);
    let zip_code = extract_zip(raw_zip);
    let zip_ok = zip_code.len() == 5 && zip_code.bytes().all(|byte| byte.is_ascii_digit());
    if !zip_ok {
        errors.push(format!("Invalid US 5-digit ZIP code: {raw_zip}"));
    }

    let mut state_code = trimmed(&raw.province_code).to_uppercase();
    let mut state_name = trimmed(&raw.province).to_string();

    if !state_code.is_empty() {
        if let Some(name) = state_name_for_code(&state_code) {
            state_name = name.to_string();
        } else if let Some(code) = code_for_state_name(&state_name.to_lowercase()) {
            state_code = code.to_string();
            state_name = state_name_for_code(code).unwrap_or(&state_name).to_string();
        } else {
            errors.push(format!(
                "Invalid US state/province: {}",
                if state_name.is_empty() {
                    &state_code
                } else {
                    &state_name
                }
            ));
        }
    } else if let Some(code) = code_for_state_name(&state_name.to_lowercase()) {
        state_code = code.to_string();
        state_name = state_name_for_code(code).unwrap_or(&state_name).to_string();
    } else {
        errors.push(format!(
            "Invalid US state/province: {}",
            if state_name.is_empty() {
                &state_code
            } else {
                &state_name
            }
        ));
    }

    let clean_phone: String = trimmed(&raw.phone)
        .chars()
        .filter(|ch| ch.is_ascii_digit() || *ch == '+')
        .collect();
    let phone = if clean_phone.len() >= 10 {
        clean_phone
    } else {
        "+10000000000".to_string()
    };

    let country_code = {
        let value = trimmed(&raw.country_code).to_uppercase();
        if value.is_empty() {
            "US".to_string()
        } else {
            value
        }
    };

    let country = {
        let value = trimmed(&raw.country);
        if value.is_empty() {
            "United States".to_string()
        } else {
            value.to_string()
        }
    };

    NormalizedAddress {
        name,
        address1,
        address2,
        city,
        state_code,
        state_name,
        zip_code,
        country,
        country_code,
        phone,
        is_valid: errors.is_empty(),
        validation_errors: errors,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn raw(province_code: &str, province: &str, zip: &str) -> RawAddress {
        RawAddress {
            name: Some("Jane Doe".into()),
            address1: Some("1 Main St".into()),
            city: Some("Austin".into()),
            province: Some(province.into()),
            province_code: Some(province_code.into()),
            zip: Some(zip.into()),
            phone: Some("(512) 555-0100".into()),
            ..Default::default()
        }
    }

    #[test]
    fn valid_us_address() {
        let result = normalize_address(&raw("TX", "Texas", "78701"));
        assert!(result.is_valid, "errors: {:?}", result.validation_errors);
        assert_eq!(result.state_code, "TX");
        assert_eq!(result.state_name, "Texas");
        assert_eq!(result.zip_code, "78701");
        assert_eq!(result.phone, "5125550100");
        assert_eq!(result.country_code, "US");
        assert_eq!(result.country, "United States");
    }

    #[test]
    fn state_name_resolves_to_code() {
        let mut input = raw("", "california", "90210");
        input.province_code = None;
        let result = normalize_address(&input);
        assert_eq!(result.state_code, "CA");
        assert_eq!(result.state_name, "California");
        assert!(result.is_valid);
    }

    #[test]
    fn zip_plus_four_takes_first_group() {
        let result = normalize_address(&raw("TX", "Texas", "78701-1234"));
        assert_eq!(result.zip_code, "78701");
        assert!(result.is_valid);
    }

    #[test]
    fn invalid_state_and_zip_are_reported() {
        let result = normalize_address(&raw("ZZ", "Nowhere", "abc"));
        assert!(!result.is_valid);
        assert!(result
            .validation_errors
            .iter()
            .any(|error| error.starts_with("Invalid US state/province")));
        assert!(result
            .validation_errors
            .iter()
            .any(|error| error.starts_with("Invalid US 5-digit ZIP code")));
    }

    #[test]
    fn short_phone_falls_back() {
        let mut input = raw("TX", "Texas", "78701");
        input.phone = Some("12345".into());
        assert_eq!(normalize_address(&input).phone, "+10000000000");
    }

    #[test]
    fn missing_city_is_reported() {
        let mut input = raw("TX", "Texas", "78701");
        input.city = Some("   ".into());
        let result = normalize_address(&input);
        assert!(result
            .validation_errors
            .contains(&"City is required".to_string()));
    }
}
