//! `/api/auth/*` routes. Ported from `server/routes/api/auth.routes.ts`.

use axum::routing::{get, post, put};
use axum::Router;

use crate::modules::AppState;

use super::{account, login, settings_controller, two_factor, users};

pub fn router() -> Router<AppState> {
    Router::new()
        .route(
            "/settings",
            get(settings_controller::get_settings).put(settings_controller::update_settings),
        )
        .route("/login", post(login::login))
        .route("/google", post(login::google_login))
        .route("/verify-otp", post(login::verify_otp))
        .route("/2fa/setup", post(two_factor::setup_2fa))
        .route("/2fa/enable", post(two_factor::enable_2fa))
        .route("/2fa/initiate", post(two_factor::initiate_setup))
        .route("/2fa/disable", post(two_factor::disable_2fa))
        .route("/2fa/reset", post(two_factor::reset_2fa))
        .route("/me", get(account::me))
        .route("/profile", put(account::update_profile))
        .route(
            "/avatar",
            put(account::update_avatar).delete(account::delete_avatar),
        )
        .route("/change-password", post(account::change_password))
        .route("/register", post(users::register))
        .route("/users", get(users::list_users))
}
