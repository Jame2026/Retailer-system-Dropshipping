//! Port of `server/services/auth/admin.service.ts`.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use sqlx::{FromRow, PgPool};

use crate::config::AppConfig;
use crate::error::ApiError;
use crate::utils::totp::{verify_totp, TotpOptions};

use super::settings::SettingsService;
use super::token::AdminProfile;

const PROFILE_CACHE_TTL: Duration = Duration::from_secs(15);

#[derive(Debug, Clone, FromRow)]
pub struct AdminUserRow {
    pub id: String,
    pub email: String,
    #[sqlx(rename = "passwordHash")]
    pub password_hash: String,
    pub name: String,
    pub role: String,
    #[sqlx(rename = "isActive")]
    pub is_active: bool,
    #[sqlx(rename = "totpSecret")]
    pub totp_secret: Option<String>,
    #[sqlx(rename = "totpEnabled")]
    pub totp_enabled: bool,
    #[sqlx(rename = "avatarUrl")]
    pub avatar_url: Option<String>,
    #[sqlx(rename = "lastLoginAt")]
    pub last_login_at: Option<chrono::DateTime<chrono::Utc>>,
}

impl AdminUserRow {
    pub fn to_profile(&self) -> AdminProfile {
        AdminProfile {
            id: self.id.clone(),
            email: self.email.clone(),
            name: self.name.clone(),
            role: self.role.clone(),
            avatar_url: self.avatar_url.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct CachedAdminProfile {
    #[serde(flatten)]
    pub profile: AdminProfile,
    #[serde(rename = "isActive")]
    pub is_active: bool,
    #[serde(rename = "twoFactorEnabled")]
    pub two_factor_enabled: bool,
    #[serde(rename = "lastLoginAt")]
    pub last_login_at: Option<chrono::DateTime<chrono::Utc>>,
}

/// Admin lookups plus the 15-second profile cache used by `GET /api/auth/me`.
#[derive(Debug, Default)]
pub struct AdminService {
    profile_cache: Mutex<HashMap<String, (CachedAdminProfile, Instant)>>,
}

impl AdminService {
    pub fn new() -> Self {
        Self::default()
    }

    /// Tries the lowercased email first, then the raw value — matching the Node
    /// fallback for legacy rows that were stored with mixed case.
    pub async fn find_admin_user(
        pool: &PgPool,
        email: &str,
    ) -> Result<Option<AdminUserRow>, ApiError> {
        let trimmed = email.trim();
        let normalized = trimmed.to_lowercase();

        let user = sqlx::query_as::<_, AdminUserRow>(
            r#"SELECT * FROM "AdminUser" WHERE email = $1 LIMIT 1"#,
        )
        .bind(&normalized)
        .fetch_optional(pool)
        .await?;

        if user.is_some() || normalized == trimmed {
            return Ok(user);
        }

        let fallback = sqlx::query_as::<_, AdminUserRow>(
            r#"SELECT * FROM "AdminUser" WHERE email = $1 LIMIT 1"#,
        )
        .bind(trimmed)
        .fetch_optional(pool)
        .await?;

        Ok(fallback)
    }

    pub async fn get_active_user(
        pool: &PgPool,
        id: &str,
    ) -> Result<Option<AdminUserRow>, ApiError> {
        let user =
            sqlx::query_as::<_, AdminUserRow>(r#"SELECT * FROM "AdminUser" WHERE id = $1 LIMIT 1"#)
                .bind(id)
                .fetch_optional(pool)
                .await?;

        Ok(user.filter(|row| row.is_active))
    }

    /// Verifies a code against the user's TOTP secret using the dynamic
    /// OTP settings (digits/step/window), like `verifyOtpCode`.
    pub async fn verify_otp_code(
        pool: &PgPool,
        config: &AppConfig,
        settings: &SettingsService,
        user: &AdminUserRow,
        code: &str,
    ) -> bool {
        let Some(secret) = user.totp_secret.as_deref() else {
            return false;
        };

        let current = settings.get_all(pool, config).await;
        let options = TotpOptions {
            digits: current.auth_otp_length,
            step: current.auth_otp_step_seconds as u64,
            window: current.auth_otp_window_steps as u64,
            timestamp_ms: None,
        };

        verify_totp(secret, code, options)
    }

    pub async fn get_cached_profile(
        &self,
        pool: &PgPool,
        user_id: &str,
    ) -> Result<Option<CachedAdminProfile>, ApiError> {
        {
            let cache = self.profile_cache.lock().expect("profile cache poisoned");
            if let Some((cached, expires)) = cache.get(user_id) {
                if *expires > Instant::now() {
                    return Ok(Some(cached.clone()));
                }
            }
        }

        let Some(user) =
            sqlx::query_as::<_, AdminUserRow>(r#"SELECT * FROM "AdminUser" WHERE id = $1 LIMIT 1"#)
                .bind(user_id)
                .fetch_optional(pool)
                .await?
        else {
            return Ok(None);
        };

        let cached = CachedAdminProfile {
            profile: user.to_profile(),
            is_active: user.is_active,
            two_factor_enabled: user.totp_enabled,
            last_login_at: user.last_login_at,
        };

        self.profile_cache
            .lock()
            .expect("profile cache poisoned")
            .insert(
                user_id.to_string(),
                (cached.clone(), Instant::now() + PROFILE_CACHE_TTL),
            );

        Ok(Some(cached))
    }

    pub fn invalidate_profile_cache(&self, user_id: &str) {
        self.profile_cache
            .lock()
            .expect("profile cache poisoned")
            .remove(user_id);
    }

    pub async fn mark_logged_in(&self, pool: &PgPool, user_id: &str) -> Result<(), ApiError> {
        sqlx::query(
            r#"UPDATE "AdminUser" SET "lastLoginAt" = NOW(), "updatedAt" = NOW() WHERE id = $1"#,
        )
        .bind(user_id)
        .execute(pool)
        .await?;

        self.invalidate_profile_cache(user_id);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn profile_maps_avatar_and_role() {
        let row = AdminUserRow {
            id: "u1".into(),
            email: "a@b.c".into(),
            password_hash: "hash".into(),
            name: "Admin".into(),
            role: "operator".into(),
            is_active: true,
            totp_secret: None,
            totp_enabled: false,
            avatar_url: Some("data:image/png;base64,abc".into()),
            last_login_at: None,
        };

        let profile = row.to_profile();
        assert_eq!(profile.id, "u1");
        assert_eq!(
            profile.avatar_url.as_deref(),
            Some("data:image/png;base64,abc")
        );
    }

    #[test]
    fn cache_invalidation_removes_entry() {
        let service = AdminService::new();
        service.profile_cache.lock().unwrap().insert(
            "u1".into(),
            (
                CachedAdminProfile {
                    profile: AdminProfile {
                        id: "u1".into(),
                        email: "a@b.c".into(),
                        name: "A".into(),
                        role: "operator".into(),
                        avatar_url: None,
                    },
                    is_active: true,
                    two_factor_enabled: false,
                    last_login_at: None,
                },
                Instant::now() + PROFILE_CACHE_TTL,
            ),
        );

        service.invalidate_profile_cache("u1");
        assert!(service.profile_cache.lock().unwrap().is_empty());
    }
}
