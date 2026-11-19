use std::sync::Arc;

use axum::body::Body;
use axum::http::{header, Request, StatusCode};
use axum::Router;
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tokio::sync::Mutex;
use tower::ServiceExt;

use backend::database;
use backend::modules::memory::{router, MemoryState};

struct TestApp {
    app: Router,
    state: MemoryState,
    _dir: tempfile::TempDir,
}

async fn test_app() -> TestApp {
    let dir = tempfile::tempdir().expect("tempdir");
    let root = dir.path().join("memory");
    tokio::fs::create_dir_all(&root).await.expect("memory root");
    let root = tokio::fs::canonicalize(&root)
        .await
        .expect("canonical root");

    let pool = database::init_memory_pool(&dir.path().join("memory.db"))
        .await
        .expect("pool");

    let state = MemoryState {
        pool,
        root,
        admin_token: None,
        write_lock: Arc::new(Mutex::new(())),
    };

    TestApp {
        app: router(state.clone()),
        state,
        _dir: dir,
    }
}

async fn send(app: &Router, request: Request<Body>) -> (StatusCode, Value) {
    let response = app.clone().oneshot(request).await.expect("response");
    let status = response.status();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    (status, value)
}

fn json_request(method: &str, uri: &str, body: Value) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(uri)
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(body.to_string()))
        .expect("request")
}

fn get_request(uri: &str) -> Request<Body> {
    Request::builder()
        .method("GET")
        .uri(uri)
        .body(Body::empty())
        .expect("request")
}

fn empty_request(method: &str, uri: &str) -> Request<Body> {
    Request::builder()
        .method(method)
        .uri(uri)
        .body(Body::empty())
        .expect("request")
}

#[tokio::test]
async fn health_reports_zero_memories() {
    let test = test_app().await;
    let (status, body) = send(&test.app, get_request("/api/memory/health")).await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["success"], json!(true));
    assert_eq!(body["data"]["indexed"], json!(0));
}

#[tokio::test]
async fn create_writes_file_and_search_finds_it() {
    let test = test_app().await;

    let (status, body) = send(
        &test.app,
        json_request(
            "POST",
            "/api/memory/memories",
            json!({
                "type": "project",
                "name": "Search me",
                "description": "roundtrip",
                "tags": ["Test"],
                "body": "unique needle in the body"
            }),
        ),
    )
    .await;

    assert_eq!(status, StatusCode::CREATED);
    let id = body["data"]["id"].as_str().expect("id").to_string();
    let relative = body["data"]["path"].as_str().expect("path").to_string();
    assert_eq!(relative, "project/search-me.md");

    // Markdown is the source of truth: the file must exist on disk.
    let file = test.state.root.join(&relative);
    let raw = tokio::fs::read_to_string(&file).await.expect("file exists");
    assert!(raw.starts_with("---\n"));
    assert!(raw.contains("unique needle in the body"));

    let (status, body) = send(
        &test.app,
        get_request(&format!("/api/memory/memories/{id}")),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        body["data"]["body"].as_str().unwrap().trim(),
        "unique needle in the body"
    );
    assert_eq!(body["data"]["tags"], json!(["test"]));

    let (status, body) = send(&test.app, get_request("/api/memory/memories?q=needle")).await;
    assert_eq!(status, StatusCode::OK);
    let items = body["data"]["items"].as_array().expect("items");
    assert_eq!(items.len(), 1);
    assert!(items[0]["snippet"].as_str().unwrap().contains("needle"));
}

#[tokio::test]
async fn update_renames_path_and_keeps_id() {
    let test = test_app().await;

    let (_, created) = send(
        &test.app,
        json_request(
            "POST",
            "/api/memory/memories",
            json!({
                "type": "user",
                "name": "First name",
                "description": "desc",
                "body": "hello"
            }),
        ),
    )
    .await;
    let id = created["data"]["id"].as_str().unwrap().to_string();
    let created_at = created["data"]["created_at"].as_str().unwrap().to_string();

    let (status, updated) = send(
        &test.app,
        json_request(
            "PUT",
            &format!("/api/memory/memories/{id}"),
            json!({ "name": "Second name", "body": "updated body" }),
        ),
    )
    .await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(updated["data"]["id"], json!(id));
    assert_eq!(updated["data"]["path"], json!("user/second-name.md"));

    // Old path is gone, new file exists, created_at preserved.
    assert!(!test.state.root.join("user/first-name.md").exists());
    let (status, body) = send(
        &test.app,
        get_request(&format!("/api/memory/memories/{id}")),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["created_at"], json!(created_at));
    assert_eq!(
        body["data"]["body"].as_str().unwrap().trim(),
        "updated body"
    );
}

#[tokio::test]
async fn delete_removes_file_and_index() {
    let test = test_app().await;

    let (_, created) = send(
        &test.app,
        json_request(
            "POST",
            "/api/memory/memories",
            json!({"type": "reference", "name": "Doc", "description": "d", "body": "b"}),
        ),
    )
    .await;
    let id = created["data"]["id"].as_str().unwrap().to_string();

    let (status, _) = send(
        &test.app,
        empty_request("DELETE", &format!("/api/memory/memories/{id}")),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    assert!(!test.state.root.join("reference/doc.md").exists());
    let (status, _) = send(
        &test.app,
        get_request(&format!("/api/memory/memories/{id}")),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn reindex_rebuilds_a_wiped_index() {
    let test = test_app().await;

    send(
        &test.app,
        json_request(
            "POST",
            "/api/memory/memories",
            json!({"type": "project", "name": "Heal me", "description": "d", "body": "healing"}),
        ),
    )
    .await;

    // Simulate index loss; the Markdown file is untouched.
    sqlx::query("DELETE FROM memory_fts")
        .execute(&test.state.pool)
        .await
        .unwrap();
    sqlx::query("DELETE FROM memory")
        .execute(&test.state.pool)
        .await
        .unwrap();

    let (status, body) = send(
        &test.app,
        empty_request("POST", "/api/memory/admin/reindex"),
    )
    .await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["indexed"], json!(1));

    let (_, body) = send(&test.app, get_request("/api/memory/memories?q=healing")).await;
    assert_eq!(body["data"]["items"].as_array().unwrap().len(), 1);

    // Idempotent: a second pass changes nothing.
    let (_, body) = send(
        &test.app,
        empty_request("POST", "/api/memory/admin/reindex"),
    )
    .await;
    assert_eq!(body["data"]["indexed"], json!(0));
    assert_eq!(body["data"]["unchanged"], json!(1));
}

#[tokio::test]
async fn fts_operators_in_search_do_not_error() {
    let test = test_app().await;

    let (status, body) = send(
        &test.app,
        get_request("/api/memory/memories?q=%27%20OR%201%3D1%20--"),
    )
    .await;

    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["items"].as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn rejects_bad_type_and_bad_id() {
    let test = test_app().await;

    let (status, body) = send(
        &test.app,
        json_request(
            "POST",
            "/api/memory/memories",
            json!({"type": "secrets", "name": "x", "description": "y", "body": "z"}),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["success"], json!(false));

    // Either the router refuses the encoded separator (404) or the id validator
    // rejects it (400); it must never be treated as a real id.
    let (status, _) = send(
        &test.app,
        get_request("/api/memory/memories/..%2F..%2Fetc%2Fpasswd"),
    )
    .await;
    assert!(status.is_client_error(), "unexpected status: {status}");

    let (status, _) = send(
        &test.app,
        get_request("/api/memory/memories?type=../../etc"),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn malformed_json_uses_error_envelope() {
    let test = test_app().await;

    let request = Request::builder()
        .method("POST")
        .uri("/api/memory/memories")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from("{ not json"))
        .unwrap();
    let (status, body) = send(&test.app, request).await;

    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["success"], json!(false));
    assert!(body["error"].is_string());
}

#[tokio::test]
async fn admin_reindex_requires_bearer_when_token_configured() {
    let mut test = test_app().await;
    test.state.admin_token = Some("secret".to_string());
    let app = router(test.state.clone());

    let (status, _) = send(&app, empty_request("POST", "/api/memory/admin/reindex")).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let request = Request::builder()
        .method("POST")
        .uri("/api/memory/admin/reindex")
        .header(header::AUTHORIZATION, "Bearer secret")
        .body(Body::empty())
        .unwrap();
    let (status, _) = send(&app, request).await;
    assert_eq!(status, StatusCode::OK);
}
