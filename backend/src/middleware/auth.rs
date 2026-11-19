//! JWT admin authentication, ported from `server/middleware/authAdmin.ts`.

use axum::extract::FromRequestParts;
use axum::http::{header, request::Parts, HeaderMap};

use crate::error::ApiError;
use crate::modules::auth::token::{verify_access_token, AccessClaims};
use crate::modules::AppState;

/// Verified admin claims extracted from a `Bearer` access token.
#[derive(Debug, Clone)]
pub struct AuthAdmin(pub AccessClaims);

impl FromRequestParts<AppState> for AuthAdmin {
    type Rejection = ApiError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let header = parts
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|value| value.to_str().ok());

        let Some(value) = header else {
            return Err(ApiError::unauthorized(
                "Authentication required. Bearer token missing.",
            ));
        };

        let Some(token) = value.strip_prefix("Bearer ") else {
            return Err(ApiError::unauthorized(
                "Authentication required. Bearer token missing.",
            ));
        };

        verify_access_token(&state.config, token).map(AuthAdmin)
    }
}

/// `authAdmin` plus the `role === "superadmin"` check from
/// `server/controllers/auth/settings.controller.ts`.
#[derive(Debug, Clone)]
pub struct SuperAdmin(pub AccessClaims);

impl FromRequestParts<AppState> for SuperAdmin {
    type Rejection = ApiError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let AuthAdmin(claims) = AuthAdmin::from_request_parts(parts, state).await?;

        if claims.role != "superadmin" {
            return Err(ApiError::forbidden("Superadmin role required"));
        }

        Ok(SuperAdmin(claims))
    }
}

/// Static bearer-token gate used by the memory admin endpoint.
///
/// `expected == None` means no token is configured (local development only) and
/// the request is allowed through.
pub fn require_bearer(headers: &HeaderMap, expected: Option<&str>) -> Result<(), ApiError> {
    let Some(expected) = expected else {
        return Ok(());
    };

    let provided = headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "));

    match provided {
        Some(token) if constant_time_eq(token.as_bytes(), expected.as_bytes()) => Ok(()),
        _ => Err(ApiError::unauthorized("invalid bearer token")),
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn comparison_is_length_aware() {
        assert!(constant_time_eq(b"abc", b"abc"));
        assert!(!constant_time_eq(b"abc", b"abd"));
        assert!(!constant_time_eq(b"abc", b"abcd"));
    }

    #[test]
    fn allows_when_no_token_is_configured() {
        assert!(require_bearer(&HeaderMap::new(), None).is_ok());
    }

    #[test]
    fn rejects_missing_or_wrong_token() {
        assert!(require_bearer(&HeaderMap::new(), Some("secret")).is_err());

        let mut headers = HeaderMap::new();
        headers.insert(header::AUTHORIZATION, "Bearer nope".parse().unwrap());
        assert!(require_bearer(&headers, Some("secret")).is_err());

        headers.insert(header::AUTHORIZATION, "Bearer secret".parse().unwrap());
        assert!(require_bearer(&headers, Some("secret")).is_ok());
    }
}
