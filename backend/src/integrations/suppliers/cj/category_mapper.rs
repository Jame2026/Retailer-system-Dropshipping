//! Port of `server/integrations/cj/cj.category.mapper.ts`.
//!
//! Static top-level categories plus a mutable map populated from the live CJ
//! category tree. The Node module keeps these maps at module scope; Rust uses a
//! `OnceLock<Mutex<..>>` with the same lifetime.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

use serde_json::{json, Value};

#[derive(Debug, Clone)]
struct ParentMeta {
    parent_name: String,
    parent_id: String,
    sub_name: Option<String>,
}

#[derive(Debug, Default)]
struct CategoryMaps {
    alias_to_id: HashMap<String, String>,
    id_to_parent: HashMap<String, ParentMeta>,
    name_to_parent: HashMap<String, ParentMeta>,
}

const TOP_LEVEL: &[(&str, &str, &[&str])] = &[
    (
        "2FE8A083-5E7B-4179-896D-561EA116F730",
        "Women's Clothing",
        &[
            "women-clothing",
            "womens clothing",
            "women's clothing",
            "women",
            "womens",
            "dresses",
        ],
    ),
    (
        "B8302697-CF47-4211-9BD0-DFE8995AEB30",
        "Men's Clothing",
        &[
            "men-clothing",
            "mens clothing",
            "men's clothing",
            "men",
            "mens",
        ],
    ),
    (
        "2409110611570657700",
        "Pet Supplies",
        &[
            "pet-supplies",
            "pet supplies",
            "pets",
            "pet",
            "dogs",
            "cats",
        ],
    ),
    (
        "52FC6CA5-669B-4D0B-B1AC-415675931399",
        "Home, Garden & Furniture",
        &[
            "home-garden",
            "home & garden",
            "home, garden & furniture",
            "home garden",
            "home & kitchen",
            "furniture",
        ],
    ),
    (
        "2C7D4A0B-1AB2-41EC-8F9E-13DC31B1C902",
        "Health, Beauty & Hair",
        &[
            "health-beauty",
            "health & beauty",
            "health, beauty & hair",
            "health beauty",
            "beauty",
        ],
    ),
    (
        "2837816E-2FEA-4455-845C-6F40C6D70D1E",
        "Jewelry & Watches",
        &[
            "jewelry-watches",
            "jewelry & watches",
            "jewelry watches",
            "jewelry",
            "watches",
        ],
    ),
    (
        "2415A90C-5D7B-4CC7-BA8C-C0949F9FF5D8",
        "Bags & Shoes",
        &[
            "bags-shoes",
            "bags & shoes",
            "bags and shoes",
            "bags shoes",
            "bags",
            "shoes",
        ],
    ),
    (
        "A50A92FA-BCB3-4716-9BD9-BEC629BEE735",
        "Toys, Kids & Babies",
        &[
            "toys-baby",
            "toys, kids & babies",
            "toys, kids & baby",
            "toys & babies",
            "toys",
            "kids",
            "baby",
        ],
    ),
    (
        "4B397425-26C1-4D0E-B6D2-96B0B03689DB",
        "Sports & Outdoors",
        &[
            "sports-outdoors",
            "sports & outdoors",
            "sports and outdoors",
            "sports",
            "outdoors",
        ],
    ),
    (
        "D9E66BF8-4E81-4CAB-A425-AEDEC5FBFBF2",
        "Consumer Electronics",
        &[
            "consumer-electronics",
            "consumer electronics",
            "electronics",
        ],
    ),
    (
        "E9FDC79A-8365-4CA6-AC23-64D971F08B8B",
        "Phones & Accessories",
        &[
            "phones-accessories",
            "phones & accessories",
            "phones and accessories",
            "phones",
            "phone accessories",
        ],
    ),
    (
        "1126E280-CB7D-418A-90AB-7118E2D97CCC",
        "Computer & Office",
        &[
            "computer-office",
            "computer & office",
            "computer and office",
            "computer",
            "office",
        ],
    ),
    (
        "6A5D2EB4-13BD-462E-A627-78CFED11B2A2",
        "Home Improvement",
        &["home-improvement", "home improvement", "tools"],
    ),
    (
        "A2F799BE-FB59-428E-A953-296AA2673FCF",
        "Automobiles & Motorcycles",
        &[
            "automobiles",
            "automobiles & motorcycles",
            "automobiles and motorcycles",
            "cars",
            "motorcycles",
        ],
    ),
];

const COMMON_LEAVES: &[(&str, &str)] = &[
    ("Woman Boots", "Bags & Shoes"),
    ("Man Boots", "Bags & Shoes"),
    ("Formal Shoes", "Bags & Shoes"),
    ("Smart Watches", "Consumer Electronics"),
    ("Necklace & Pendants", "Jewelry & Watches"),
    ("Pet Mats", "Pet Supplies"),
    ("Human Hair Wigs", "Health, Beauty & Hair"),
    ("Wall Lamps", "Home Improvement"),
    ("Silicone Cases", "Phones & Accessories"),
    ("Sports Accessories", "Sports & Outdoors"),
    ("Wide Leg Pants", "Women's Clothing"),
    ("Men's Sweaters", "Men's Clothing"),
    ("Girl Clothing Sets", "Toys, Kids & Babies"),
    ("Home Office Storage", "Home, Garden & Furniture"),
    ("Office & School Supplies", "Computer & Office"),
    ("Helmet Headset", "Automobiles & Motorcycles"),
];

fn build_maps() -> CategoryMaps {
    let mut maps = CategoryMaps::default();

    for (id, name, aliases) in TOP_LEVEL {
        let meta = ParentMeta {
            parent_name: (*name).to_string(),
            parent_id: (*id).to_string(),
            sub_name: None,
        };
        maps.alias_to_id
            .insert(id.to_lowercase(), (*id).to_string());
        maps.alias_to_id
            .insert(name.to_lowercase(), (*id).to_string());
        maps.id_to_parent.insert(id.to_lowercase(), meta.clone());
        maps.name_to_parent.insert(name.to_lowercase(), meta);
        for alias in *aliases {
            maps.alias_to_id
                .insert(alias.to_lowercase(), (*id).to_string());
        }
    }

    for (leaf, parent_name) in COMMON_LEAVES {
        if let Some((id, _, _)) = TOP_LEVEL.iter().find(|(_, name, _)| name == parent_name) {
            maps.name_to_parent.insert(
                leaf.to_lowercase(),
                ParentMeta {
                    parent_name: (*parent_name).to_string(),
                    parent_id: (*id).to_string(),
                    sub_name: Some((*leaf).to_string()),
                },
            );
        }
    }

    maps
}

fn maps() -> &'static Mutex<CategoryMaps> {
    static MAPS: OnceLock<Mutex<CategoryMaps>> = OnceLock::new();
    MAPS.get_or_init(|| Mutex::new(build_maps()))
}

fn text(value: &Value, key: &str) -> Option<String> {
    value
        .get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|text| !text.is_empty())
        .map(str::to_string)
}

/// Feeds the live CJ category tree into the lookup maps.
pub fn register_category_tree(raw_categories: &[Value]) {
    let mut maps = maps().lock().expect("category map poisoned");

    for cat in raw_categories {
        let parent_id = text(cat, "categoryFirstId")
            .or_else(|| text(cat, "categoryId"))
            .or_else(|| cat.get("id").map(value_to_string));
        let parent_name = text(cat, "categoryFirstName").or_else(|| text(cat, "categoryName"));

        let (Some(parent_id), Some(parent_name)) = (parent_id, parent_name) else {
            continue;
        };

        let meta = ParentMeta {
            parent_name: parent_name.clone(),
            parent_id: parent_id.clone(),
            sub_name: None,
        };
        maps.alias_to_id
            .insert(parent_id.to_lowercase(), parent_id.clone());
        maps.alias_to_id
            .insert(parent_name.to_lowercase(), parent_id.clone());
        maps.id_to_parent
            .insert(parent_id.to_lowercase(), meta.clone());
        maps.name_to_parent.insert(parent_name.to_lowercase(), meta);

        let sub_list = cat
            .get("categoryFirstList")
            .or_else(|| cat.get("children"))
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();

        for sub in &sub_list {
            let sub_id = text(sub, "categorySecondId")
                .or_else(|| text(sub, "categoryId"))
                .or_else(|| sub.get("id").map(value_to_string));
            let sub_name = text(sub, "categorySecondName").or_else(|| text(sub, "categoryName"));

            if let Some(sub_id) = &sub_id {
                maps.id_to_parent.insert(
                    sub_id.to_lowercase(),
                    ParentMeta {
                        parent_name: parent_name.clone(),
                        parent_id: parent_id.clone(),
                        sub_name: sub_name.clone(),
                    },
                );
            }
            if let Some(sub_name) = &sub_name {
                maps.name_to_parent.insert(
                    sub_name.to_lowercase(),
                    ParentMeta {
                        parent_name: parent_name.clone(),
                        parent_id: parent_id.clone(),
                        sub_name: Some(sub_name.clone()),
                    },
                );
            }

            let leaves = sub
                .get("categorySecondList")
                .or_else(|| sub.get("children"))
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_default();

            for leaf in &leaves {
                let leaf_id = text(leaf, "categoryThirdId")
                    .or_else(|| text(leaf, "categoryId"))
                    .or_else(|| leaf.get("id").map(value_to_string));
                let leaf_name =
                    text(leaf, "categoryThirdName").or_else(|| text(leaf, "categoryName"));

                if let Some(leaf_id) = &leaf_id {
                    maps.id_to_parent.insert(
                        leaf_id.to_lowercase(),
                        ParentMeta {
                            parent_name: parent_name.clone(),
                            parent_id: parent_id.clone(),
                            sub_name: leaf_name.clone(),
                        },
                    );
                }
                if let Some(leaf_name) = &leaf_name {
                    maps.name_to_parent.insert(
                        leaf_name.to_lowercase(),
                        ParentMeta {
                            parent_name: parent_name.clone(),
                            parent_id: parent_id.clone(),
                            sub_name: Some(leaf_name.clone()),
                        },
                    );
                }
            }
        }
    }
}

/// `resolveCjCategoryId`: aliases resolve to CJ ids; unknown values pass through.
pub fn resolve_category_id(raw: Option<&str>) -> Option<String> {
    let raw = raw?.trim();
    if raw.is_empty() {
        return None;
    }

    let lower = raw.to_lowercase();
    if lower == "all" || lower == "all categories" {
        return None;
    }

    let maps = maps().lock().expect("category map poisoned");
    Some(
        maps.alias_to_id
            .get(&lower)
            .cloned()
            .unwrap_or_else(|| raw.to_string()),
    )
}

/// `formatCategoryBreadcrumb`.
pub fn format_category_breadcrumb(
    category_name: Option<&str>,
    category_id: Option<&str>,
    query_category_id: Option<&str>,
) -> String {
    let raw_name = category_name.unwrap_or("").trim();

    if raw_name.is_empty() && category_id.is_none() && query_category_id.is_none() {
        return "General".to_string();
    }

    let maps = maps().lock().expect("category map poisoned");

    if let Some(query_id) = query_category_id {
        if let Some(resolved) = resolve_category_id(Some(query_id)) {
            if let Some(meta) = maps.id_to_parent.get(&resolved.to_lowercase()) {
                if !raw_name.is_empty() && !raw_name.eq_ignore_ascii_case(&meta.parent_name) {
                    return format!("{} › {}", meta.parent_name, raw_name);
                }
                return meta.parent_name.clone();
            }
        }
    }

    if let Some(id) = category_id {
        if let Some(meta) = maps.id_to_parent.get(&id.to_lowercase()) {
            if !raw_name.is_empty() && !raw_name.eq_ignore_ascii_case(&meta.parent_name) {
                return format!("{} › {}", meta.parent_name, raw_name);
            }
            return meta.parent_name.clone();
        }
    }

    if !raw_name.is_empty() {
        if let Some(meta) = maps.name_to_parent.get(&raw_name.to_lowercase()) {
            if !raw_name.eq_ignore_ascii_case(&meta.parent_name) {
                return format!("{} › {}", meta.parent_name, raw_name);
            }
            return meta.parent_name.clone();
        }
    }

    if raw_name.is_empty() {
        "General".to_string()
    } else {
        raw_name.to_string()
    }
}

/// `DEFAULT_CJ_CATEGORIES`.
pub fn default_categories() -> Vec<Value> {
    let mut categories = vec![json!({
        "categoryId": "",
        "categoryName": "All Categories",
        "categoryLevel": 1,
    })];

    for (id, name, _) in TOP_LEVEL {
        categories.push(json!({
            "categoryId": id,
            "categoryName": name,
            "categoryLevel": 1,
        }));
    }

    categories
}

fn value_to_string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        other => other.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn aliases_resolve_to_cj_ids() {
        assert_eq!(
            resolve_category_id(Some("jewelry")).as_deref(),
            Some("2837816E-2FEA-4455-845C-6F40C6D70D1E")
        );
        assert_eq!(resolve_category_id(Some("all")), None);
        assert_eq!(
            resolve_category_id(Some("CUSTOM-ID")).as_deref(),
            Some("CUSTOM-ID")
        );
    }

    #[test]
    fn breadcrumbs_use_parent_categories() {
        assert_eq!(
            format_category_breadcrumb(Some("Smart Watches"), None, None),
            "Consumer Electronics › Smart Watches"
        );
        assert_eq!(
            format_category_breadcrumb(Some("Consumer Electronics"), None, None),
            "Consumer Electronics"
        );
        assert_eq!(format_category_breadcrumb(None, None, None), "General");
    }
}
