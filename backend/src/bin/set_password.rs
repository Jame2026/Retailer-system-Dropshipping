//! Port of `server/scripts/setAdminPassword.mjs`.
//!
//! Usage: `npm run set-password -- <email> <password> [role] [name]`
//!
//! Updates the password (and re-activates) an existing admin, or creates a new
//! admin account when the email is not present. 2FA settings are left intact.

const VALID_ROLES: [&str; 3] = ["superadmin", "operator", "support"];
const BCRYPT_COST: u32 = 10;

/// `cargo run --manifest-path` keeps the caller's working directory, so when the
/// command runs from the repository root `dotenv` does not find `backend/.env`.
/// Fall back to the file next to `Cargo.toml`.
fn load_env() {
    if dotenvy::dotenv().is_ok() {
        return;
    }
    let manifest_env = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(".env");
    let _ = dotenvy::from_path(manifest_env);
}

#[tokio::main]
async fn main() {
    load_env();

    let args: Vec<String> = std::env::args().skip(1).collect();
    let email = args.first().cloned().unwrap_or_default();
    let password = args.get(1).cloned().unwrap_or_default();
    let role = args
        .get(2)
        .cloned()
        .unwrap_or_else(|| "operator".to_string());
    let name = args
        .get(3)
        .cloned()
        .unwrap_or_else(|| "New Admin".to_string());

    if email.is_empty() || password.is_empty() {
        eprintln!("Usage: npm run set-password -- <email> <password> [role] [name]");
        std::process::exit(1);
    }
    if !is_valid_email(&email) {
        eprintln!("Invalid email address: {email}");
        std::process::exit(1);
    }
    if password.chars().count() < 8 {
        eprintln!("Password must be at least 8 characters.");
        std::process::exit(1);
    }
    if !VALID_ROLES.contains(&role.as_str()) {
        eprintln!(
            "Invalid role \"{role}\". Use one of: {}",
            VALID_ROLES.join(", ")
        );
        std::process::exit(1);
    }

    if let Err(error) = run(&email, &password, &role, &name).await {
        eprintln!("Failed: {error}");
        std::process::exit(1);
    }
}

async fn run(
    email: &str,
    password: &str,
    role: &str,
    name: &str,
) -> Result<(), Box<dyn std::error::Error>> {
    let database_url = std::env::var("DATABASE_URL")
        .map_err(|_| String::from("DATABASE_URL is required (set it in backend/.env)"))?;

    let pool = backend::database::connect_postgres(&database_url).await?;

    let normalized = email.trim().to_lowercase();
    let password_hash = bcrypt::hash(password, BCRYPT_COST)?;

    let existing = sqlx::query_as::<_, (String, String, bool)>(
        r#"SELECT id, role, "totpEnabled" FROM "AdminUser" WHERE email = $1 LIMIT 1"#,
    )
    .bind(&normalized)
    .fetch_optional(&pool)
    .await?;

    match existing {
        Some((id, existing_role, totp_enabled)) => {
            sqlx::query(
                r#"UPDATE "AdminUser"
                   SET "passwordHash" = $1, "isActive" = true, "updatedAt" = NOW()
                   WHERE id = $2"#,
            )
            .bind(&password_hash)
            .bind(&id)
            .execute(&pool)
            .await?;

            let two_factor = if totp_enabled { "enabled" } else { "disabled" };
            println!(
                "Password updated for {normalized} (role: {existing_role}, 2FA: {two_factor})"
            );
        }
        None => {
            sqlx::query(
                r#"INSERT INTO "AdminUser"
                   (id, email, "passwordHash", name, role, "isActive", "createdAt", "updatedAt")
                   VALUES (gen_random_uuid()::text, $1, $2, $3, $4, true, NOW(), NOW())"#,
            )
            .bind(&normalized)
            .bind(&password_hash)
            .bind(name)
            .bind(role)
            .execute(&pool)
            .await?;

            println!("Created admin account {normalized} (role: {role})");
        }
    }

    println!("   Existing sessions keep working until their JWT expires.");
    Ok(())
}

/// Equivalent to the Node check `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` without pulling
/// in the regex crate.
fn is_valid_email(email: &str) -> bool {
    if email.chars().any(char::is_whitespace) {
        return false;
    }

    let mut parts = email.split('@');
    let (Some(local), Some(domain)) = (parts.next(), parts.next()) else {
        return false;
    };
    if parts.next().is_some() || local.is_empty() || domain.is_empty() {
        return false;
    }

    match domain.rfind('.') {
        Some(dot) => dot > 0 && dot + 1 < domain.len(),
        None => false,
    }
}
