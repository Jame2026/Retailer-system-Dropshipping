//! Port of `server/config/env.ts` (zod schema) plus the memory-store settings.

pub mod constants;

use std::fmt;
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NodeEnv {
    Development,
    Production,
    Test,
}

impl NodeEnv {
    fn parse(value: &str) -> Option<Self> {
        Some(match value {
            "development" => Self::Development,
            "production" => Self::Production,
            "test" => Self::Test,
            _ => return None,
        })
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Development => "development",
            Self::Production => "production",
            Self::Test => "test",
        }
    }

    pub fn is_production(self) -> bool {
        self == Self::Production
    }
}

/// One or more invalid environment variables. Collected so boot reports every
/// problem at once, like the zod `.format()` output in the Node server.
#[derive(Debug, Clone)]
pub struct ConfigError(pub Vec<String>);

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        writeln!(f, "Invalid environment variables configuration:")?;
        for problem in &self.0 {
            writeln!(f, "  - {problem}")?;
        }
        Ok(())
    }
}

impl std::error::Error for ConfigError {}

/// Durable memory store settings (Markdown files + derived SQLite index).
#[derive(Debug, Clone)]
pub struct MemoryConfig {
    pub root: PathBuf,
    pub db_path: PathBuf,
    pub admin_token: Option<String>,
    pub max_body_bytes: usize,
}

#[derive(Debug, Clone)]
pub struct RateLimitConfig {
    pub api_window_sec: u64,
    pub api_max: u32,
    pub login_window_sec: u64,
    pub login_max: u32,
    pub otp_window_sec: u64,
    pub otp_max: u32,
}

#[derive(Debug, Clone)]
pub struct OtpConfig {
    pub issuer: String,
    pub length: u32,
    pub step_seconds: u64,
    pub window_steps: u32,
    pub session_ttl_minutes: i64,
    pub require_otp: bool,
}

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub host: String,
    pub port: u16,
    pub env: NodeEnv,
    pub app_url: String,

    pub database_url: String,
    pub direct_url: Option<String>,

    pub jwt_secret: String,
    pub jwt_expires_in: String,

    pub cj_api_email: Option<String>,
    pub cj_api_key: String,
    pub cj_base_url: String,

    pub zendrop_api_key: Option<String>,
    pub zendrop_base_url: String,

    pub google_client_id: String,
    pub google_client_secret: String,

    pub hold_buffer_hours: f64,
    pub default_markup_multiplier: f64,
    pub default_shipping_buffer_usd: f64,

    pub otp: OtpConfig,
    pub rate_limit: RateLimitConfig,

    pub memory: MemoryConfig,
}

fn var(name: &str) -> Option<String> {
    std::env::var(name).ok().filter(|value| !value.is_empty())
}

fn parse_or<T: std::str::FromStr>(
    problems: &mut Vec<String>,
    name: &str,
    raw: Option<String>,
    default: T,
) -> T {
    match raw {
        None => default,
        Some(value) => match value.trim().parse::<T>() {
            Ok(parsed) => parsed,
            Err(_) => {
                problems.push(format!("{name}: expected a number, got {value:?}"));
                default
            }
        },
    }
}

/// Mirrors `boolFromEnv`: `false`/`0`/`no`/`off` are false, anything else true.
fn parse_bool(raw: Option<String>, default: bool) -> bool {
    match raw {
        None => default,
        Some(value) => !["false", "0", "no", "off"].contains(&value.to_lowercase().as_str()),
    }
}

impl AppConfig {
    pub fn from_env() -> Result<Self, ConfigError> {
        let mut problems = Vec::new();

        // `NODE_ENV` is the contract inherited from the Node server; `APP_ENV`
        // is accepted as a fallback for Rust-only deployments.
        let env_name = var("NODE_ENV").or_else(|| var("APP_ENV"));
        let env = match env_name {
            None => NodeEnv::Development,
            Some(value) => match NodeEnv::parse(&value) {
                Some(parsed) => parsed,
                None => {
                    problems.push(format!(
                        "NODE_ENV: must be development|production|test, got {value:?}"
                    ));
                    NodeEnv::Development
                }
            },
        };

        // `APP_PORT` wins so the Rust port can run beside the Node server
        // (which owns `PORT`) during the migration window.
        let port = parse_or(
            &mut problems,
            "APP_PORT/PORT",
            var("APP_PORT").or_else(|| var("PORT")),
            4000u16,
        );

        let skip_db = parse_bool(var("SKIP_DB"), false);
        let database_url = match var("DATABASE_URL") {
            Some(value) => value,
            None if skip_db => String::new(),
            None => {
                problems.push("DATABASE_URL is required".to_string());
                String::new()
            }
        };

        let jwt_secret = match var("JWT_SECRET") {
            Some(value) if value.len() >= 8 => value,
            Some(value) => {
                problems.push(format!(
                    "JWT_SECRET must be at least 8 characters (got {})",
                    value.len()
                ));
                value
            }
            None => {
                problems.push("JWT_SECRET must be at least 8 characters".to_string());
                String::new()
            }
        };

        // An empty key selects the sandbox integration, exactly like the Node
        // client treats missing/sample keys.
        let cj_api_key = var("CJ_API_KEY").unwrap_or_default();

        let otp = OtpConfig {
            issuer: var("OTP_ISSUER").unwrap_or_else(|| "Retailer Dropshipping Admin".to_string()),
            length: parse_or(&mut problems, "OTP_LENGTH", var("OTP_LENGTH"), 6u32).clamp(4, 8),
            step_seconds: parse_or(
                &mut problems,
                "OTP_STEP_SECONDS",
                var("OTP_STEP_SECONDS"),
                30u64,
            )
            .clamp(15, 120),
            window_steps: parse_or(
                &mut problems,
                "OTP_WINDOW_STEPS",
                var("OTP_WINDOW_STEPS"),
                1u32,
            )
            .min(2),
            session_ttl_minutes: parse_or(
                &mut problems,
                "OTP_SESSION_TTL_MINUTES",
                var("OTP_SESSION_TTL_MINUTES"),
                5i64,
            )
            .clamp(1, 30),
            require_otp: parse_bool(var("AUTH_REQUIRE_OTP"), true),
        };

        let rate_limit = RateLimitConfig {
            api_window_sec: parse_or(
                &mut problems,
                "RATE_LIMIT_API_WINDOW_SEC",
                var("RATE_LIMIT_API_WINDOW_SEC"),
                900u64,
            ),
            api_max: parse_or(
                &mut problems,
                "RATE_LIMIT_API_MAX",
                var("RATE_LIMIT_API_MAX"),
                600u32,
            ),
            login_window_sec: parse_or(
                &mut problems,
                "RATE_LIMIT_LOGIN_WINDOW_SEC",
                var("RATE_LIMIT_LOGIN_WINDOW_SEC"),
                900u64,
            ),
            login_max: parse_or(
                &mut problems,
                "RATE_LIMIT_LOGIN_MAX",
                var("RATE_LIMIT_LOGIN_MAX"),
                8u32,
            ),
            otp_window_sec: parse_or(
                &mut problems,
                "RATE_LIMIT_OTP_WINDOW_SEC",
                var("RATE_LIMIT_OTP_WINDOW_SEC"),
                900u64,
            ),
            otp_max: parse_or(
                &mut problems,
                "RATE_LIMIT_OTP_MAX",
                var("RATE_LIMIT_OTP_MAX"),
                6u32,
            ),
        };

        let memory = MemoryConfig {
            root: PathBuf::from(
                std::env::var("MEMORY_ROOT").unwrap_or_else(|_| "./memory".to_string()),
            ),
            db_path: PathBuf::from(
                std::env::var("MEMORY_DB").unwrap_or_else(|_| "./memory.db".to_string()),
            ),
            admin_token: var("MEMORY_ADMIN_TOKEN"),
            max_body_bytes: parse_or(
                &mut problems,
                "MEMORY_MAX_BODY_BYTES",
                var("MEMORY_MAX_BODY_BYTES"),
                256 * 1024usize,
            ),
        };

        if !problems.is_empty() {
            return Err(ConfigError(problems));
        }

        Ok(Self {
            host: std::env::var("APP_HOST").unwrap_or_else(|_| "0.0.0.0".to_string()),
            port,
            env,
            app_url: var("APP_URL").unwrap_or_else(|| format!("http://localhost:{port}")),

            database_url,
            direct_url: var("DIRECT_URL"),

            jwt_secret,
            jwt_expires_in: var("JWT_EXPIRES_IN").unwrap_or_else(|| "7d".to_string()),

            cj_api_email: var("CJ_API_EMAIL"),
            cj_api_key,
            cj_base_url: var("CJ_BASE_URL")
                .unwrap_or_else(|| "https://developers.cjdropshipping.com/api2.0/v1".to_string()),

            zendrop_api_key: var("ZENDROP_API_KEY"),
            zendrop_base_url: var("ZENDROP_BASE_URL")
                .unwrap_or_else(|| "https://api.zendrop.com/v1".to_string()),

            google_client_id: var("GOOGLE_CLIENT_ID").unwrap_or_default(),
            google_client_secret: var("GOOGLE_CLIENT_SECRET").unwrap_or_default(),

            hold_buffer_hours: parse_or(
                &mut problems,
                "HOLD_BUFFER_HOURS",
                var("HOLD_BUFFER_HOURS"),
                6.0f64,
            ),
            default_markup_multiplier: parse_or(
                &mut problems,
                "DEFAULT_MARKUP_MULTIPLIER",
                var("DEFAULT_MARKUP_MULTIPLIER"),
                2.5f64,
            ),
            default_shipping_buffer_usd: parse_or(
                &mut problems,
                "DEFAULT_SHIPPING_BUFFER_USD",
                var("DEFAULT_SHIPPING_BUFFER_USD"),
                3.0f64,
            ),

            otp,
            rate_limit,
            memory,
        })
    }
}

pub fn init_tracing(env: NodeEnv) {
    use tracing_subscriber::EnvFilter;

    let default = if env.is_production() {
        "backend=info,tower_http=info"
    } else {
        "backend=debug,tower_http=debug"
    };

    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| default.into());

    let _ = tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .try_init();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bool_defaults_match_node() {
        assert!(parse_bool(None, true));
        assert!(!parse_bool(Some("off".into()), true));
        assert!(!parse_bool(Some("FALSE".into()), true));
        assert!(parse_bool(Some("yes".into()), false));
    }

    #[test]
    fn node_env_parsing_is_strict() {
        assert_eq!(NodeEnv::parse("production"), Some(NodeEnv::Production));
        assert_eq!(NodeEnv::parse("prod"), None);
    }

    #[test]
    fn config_error_lists_every_problem() {
        let error = ConfigError(vec!["A".into(), "B".into()]);
        let text = error.to_string();
        assert!(text.contains("A") && text.contains("B"));
    }
}
