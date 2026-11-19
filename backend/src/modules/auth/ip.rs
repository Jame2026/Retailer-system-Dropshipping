//! Client IP extraction for the dynamic rate limiters.
//!
//! Express is configured with `trust proxy` disabled, so `req.ip` is the socket
//! address. `ConnectInfo` is only present when the server is served with
//! `into_make_service_with_connect_info` (production does); unit tests build the
//! router directly, so fall back to `"unknown"` instead of rejecting.

use std::convert::Infallible;
use std::net::SocketAddr;

use axum::extract::{ConnectInfo, FromRequestParts};
use axum::http::request::Parts;

pub struct ClientIp(pub String);

impl<S> FromRequestParts<S> for ClientIp
where
    S: Send + Sync,
{
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let ip = parts
            .extensions
            .get::<ConnectInfo<SocketAddr>>()
            .map(|connect_info| connect_info.0.ip().to_string())
            .unwrap_or_else(|| "unknown".to_string());

        Ok(ClientIp(ip))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::Request;

    #[tokio::test]
    async fn falls_back_to_unknown_without_connect_info() {
        let request = Request::builder().body(()).unwrap();
        let (mut parts, _) = request.into_parts();
        let ClientIp(ip) = ClientIp::from_request_parts(&mut parts, &()).await.unwrap();
        assert_eq!(ip, "unknown");
    }

    #[tokio::test]
    async fn reads_the_socket_address() {
        let address: SocketAddr = "203.0.113.7:4242".parse().unwrap();
        let mut request = Request::builder().body(()).unwrap();
        request.extensions_mut().insert(ConnectInfo(address));
        let (mut parts, _) = request.into_parts();

        let ClientIp(ip) = ClientIp::from_request_parts(&mut parts, &()).await.unwrap();
        assert_eq!(ip, "203.0.113.7");
    }
}
