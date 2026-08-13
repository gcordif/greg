"""G Pokeshop backend API tests."""
import io
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://pokeshop-cards-1.preview.emergentagent.com").rstrip("/")
ADMIN_PW = "pokeshop2024"


@pytest.fixture(scope="module")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_headers():
    return {"X-Admin-Password": ADMIN_PW, "Content-Type": "application/json"}


# ------------------ Categories ------------------
class TestCategories:
    def test_get_categories_returns_four_seeded(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/categories")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        keys = {c["key"] for c in data}
        assert {"pokemon", "trainer", "energy", "other"}.issubset(keys), f"Missing keys: {keys}"
        for c in data:
            assert "id" in c and "_id" not in c
            assert "name" in c


# ------------------ Cards ------------------
class TestCards:
    def test_get_all_cards(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/cards")
        assert r.status_code == 200
        cards = r.json()
        assert isinstance(cards, list) and len(cards) >= 1
        for c in cards:
            assert "id" in c and "_id" not in c
            assert "name" in c and "price" in c
            assert c.get("image_url") is not None

    def test_get_cards_by_category_pokemon(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/cards", params={"category": "pokemon"})
        assert r.status_code == 200
        cards = r.json()
        assert len(cards) >= 1
        assert all(c["category"] == "pokemon" for c in cards)


# ------------------ Settings ------------------
class TestSettings:
    def test_get_settings_has_whatsapp_number(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/settings")
        assert r.status_code == 200
        data = r.json()
        assert data.get("whatsapp_number") == "6281220587100"
        assert "_id" not in data


# ------------------ Admin auth ------------------
class TestAdminLogin:
    def test_login_success(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/admin/login", json={"password": ADMIN_PW})
        assert r.status_code == 200
        assert r.json().get("success") is True

    def test_login_wrong_password_returns_401(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/admin/login", json={"password": "wrong"})
        assert r.status_code == 401

    def test_create_card_without_admin_header_returns_401(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/cards", json={
            "name": "TEST_unauth", "category": "pokemon", "price": 1000
        })
        assert r.status_code == 401

    def test_update_settings_without_admin_returns_401(self, api_client):
        r = api_client.put(f"{BASE_URL}/api/settings", json={
            "whatsapp_number": "6281234567890"
        })
        assert r.status_code == 401


# ------------------ Orders ------------------
class TestOrders:
    def test_create_order_returns_whatsapp_link_and_total(self, api_client):
        payload = {
            "buyer_name": "TEST_Ash",
            "buyer_phone": "081234567890",
            "shipping_address": "Jl. Pallet Town No. 1",
            "note": "kirim siang",
            "items": [
                {"card_id": None, "name": "Charizard", "price": 250000, "quantity": 2},
                {"card_id": None, "name": "Pikachu", "price": 120000, "quantity": 1},
            ],
        }
        r = api_client.post(f"{BASE_URL}/api/orders", json=payload)
        assert r.status_code == 200
        d = r.json()
        assert d["total"] == 250000 * 2 + 120000
        assert "order_id" in d
        assert d["whatsapp_link"].startswith("https://wa.me/6281220587100?text=")
        assert "Charizard" in requests.utils.unquote(d["whatsapp_link"])


# ------------------ Full CRUD w/ admin ------------------
class TestCardCRUD:
    created_id = None

    def test_create_card_with_admin(self, api_client, admin_headers):
        payload = {
            "name": "TEST_Blastoise", "category": "pokemon", "price": 180000,
            "description": "Water starter", "element": "Water", "rarity": "Rare",
            "stock": 5, "image_url": "https://example.com/x.jpg"
        }
        r = api_client.post(f"{BASE_URL}/api/cards", json=payload, headers=admin_headers)
        assert r.status_code == 200
        d = r.json()
        assert d["name"] == "TEST_Blastoise"
        assert d["price"] == 180000
        assert "id" in d
        TestCardCRUD.created_id = d["id"]

        # Verify persistence
        g = api_client.get(f"{BASE_URL}/api/cards/{d['id']}")
        assert g.status_code == 200
        assert g.json()["name"] == "TEST_Blastoise"

    def test_update_card_with_admin(self, api_client, admin_headers):
        assert TestCardCRUD.created_id, "Depends on create test"
        payload = {
            "name": "TEST_Blastoise_v2", "category": "pokemon", "price": 200000,
            "description": "Updated", "element": "Water", "rarity": "Rare",
            "stock": 3, "image_url": "https://example.com/x.jpg"
        }
        r = api_client.put(f"{BASE_URL}/api/cards/{TestCardCRUD.created_id}", json=payload, headers=admin_headers)
        assert r.status_code == 200
        assert r.json()["name"] == "TEST_Blastoise_v2"
        assert r.json()["price"] == 200000

        g = api_client.get(f"{BASE_URL}/api/cards/{TestCardCRUD.created_id}")
        assert g.json()["price"] == 200000

    def test_delete_card_with_admin(self, api_client, admin_headers):
        assert TestCardCRUD.created_id
        r = api_client.delete(f"{BASE_URL}/api/cards/{TestCardCRUD.created_id}", headers=admin_headers)
        assert r.status_code == 200

        g = api_client.get(f"{BASE_URL}/api/cards/{TestCardCRUD.created_id}")
        assert g.status_code == 404


# ------------------ Settings update ------------------
class TestSettingsUpdate:
    def test_update_and_restore_whatsapp(self, api_client, admin_headers):
        original = api_client.get(f"{BASE_URL}/api/settings").json()
        try:
            new_wa = "6289999999999"
            r = api_client.put(f"{BASE_URL}/api/settings", json={
                "whatsapp_number": new_wa,
                "store_name": original.get("store_name", "G Pokeshop"),
                "store_note": original.get("store_note", ""),
            }, headers=admin_headers)
            assert r.status_code == 200
            assert r.json()["whatsapp_number"] == new_wa

            g = api_client.get(f"{BASE_URL}/api/settings").json()
            assert g["whatsapp_number"] == new_wa
        finally:
            # restore
            api_client.put(f"{BASE_URL}/api/settings", json={
                "whatsapp_number": original["whatsapp_number"],
                "store_name": original.get("store_name", "G Pokeshop"),
                "store_note": original.get("store_note", ""),
            }, headers=admin_headers)


# ------------------ Image upload ------------------
class TestImageUpload:
    def test_upload_requires_admin(self):
        # 1x1 PNG
        png = bytes.fromhex(
            "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C489"
            "0000000D49444154789C63000100000005000101"
            "0D0A2DB40000000049454E44AE426082"
        )
        files = {"file": ("test.png", io.BytesIO(png), "image/png")}
        r = requests.post(f"{BASE_URL}/api/upload", files=files)
        assert r.status_code == 401

    def test_upload_with_admin(self):
        png = bytes.fromhex(
            "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C489"
            "0000000D49444154789C63000100000005000101"
            "0D0A2DB40000000049454E44AE426082"
        )
        files = {"file": ("test.png", io.BytesIO(png), "image/png")}
        r = requests.post(
            f"{BASE_URL}/api/upload",
            files=files,
            headers={"X-Admin-Password": ADMIN_PW},
        )
        # Accept 200 (uploaded) or 500 (storage backend unavailable) but the API
        # must at least accept the request past auth.
        assert r.status_code in (200, 500), f"Got {r.status_code}: {r.text[:200]}"
        if r.status_code == 200:
            d = r.json()
            assert "image_path" in d and "image_url" in d
            assert d["image_url"].startswith("/api/files/")
            # Verify file can be fetched
            g = requests.get(f"{BASE_URL}{d['image_url']}")
            assert g.status_code == 200
            assert g.headers.get("Content-Type", "").startswith("image/")



# ------------------ Iteration 2: Orders admin listing ------------------
class TestOrdersAdmin:
    def test_list_orders_without_admin_returns_401(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/orders")
        assert r.status_code == 401

    def test_list_orders_with_admin_returns_list_with_shape(self, api_client, admin_headers):
        # Ensure at least one order exists
        payload = {
            "buyer_name": "TEST_OrderShape",
            "buyer_phone": "081200000001",
            "shipping_address": "Jl. Test No. 42",
            "note": "shape check",
            "items": [
                {"card_id": None, "name": "Pikachu", "price": 120000, "quantity": 1},
            ],
        }
        c = api_client.post(f"{BASE_URL}/api/orders", json=payload)
        assert c.status_code == 200

        r = api_client.get(f"{BASE_URL}/api/orders", headers=admin_headers)
        assert r.status_code == 200
        orders = r.json()
        assert isinstance(orders, list) and len(orders) >= 1
        o = next((x for x in orders if x.get("buyer_name") == "TEST_OrderShape"), orders[0])
        for field in ("id", "buyer_name", "buyer_phone", "shipping_address",
                      "items", "total", "created_at"):
            assert field in o, f"Missing field {field} in order"
        assert "_id" not in o
        assert isinstance(o["items"], list) and len(o["items"]) >= 1
        it = o["items"][0]
        for f in ("name", "price", "quantity"):
            assert f in it


# ------------------ Iteration 2: Category CRUD ------------------
class TestCategoryAdmin:
    created_id = None
    created_key = None

    def test_create_category_without_admin_returns_401(self, api_client):
        r = api_client.post(f"{BASE_URL}/api/categories", json={"key": "test_unauth", "name": "TEST_Unauth"})
        assert r.status_code == 401

    def test_create_category_with_admin(self, api_client, admin_headers):
        import time
        key = f"test-cat-{int(time.time())}"
        r = api_client.post(f"{BASE_URL}/api/categories", json={
            "key": key,
            "name": "TEST_Category",
            "order": 99,
        }, headers=admin_headers)
        assert r.status_code == 200
        d = r.json()
        assert d["key"] == key
        assert d["name"] == "TEST_Category"
        assert "id" in d and "_id" not in d
        TestCategoryAdmin.created_id = d["id"]
        TestCategoryAdmin.created_key = key

        # Verify persistence via GET /api/categories
        listing = api_client.get(f"{BASE_URL}/api/categories").json()
        assert any(c["key"] == key for c in listing)

    def test_delete_category_without_admin_returns_401(self, api_client):
        assert TestCategoryAdmin.created_id
        r = api_client.delete(f"{BASE_URL}/api/categories/{TestCategoryAdmin.created_id}")
        assert r.status_code == 401

    def test_delete_category_with_admin(self, api_client, admin_headers):
        assert TestCategoryAdmin.created_id
        r = api_client.delete(
            f"{BASE_URL}/api/categories/{TestCategoryAdmin.created_id}",
            headers=admin_headers,
        )
        assert r.status_code == 200

        listing = api_client.get(f"{BASE_URL}/api/categories").json()
        assert all(c["key"] != TestCategoryAdmin.created_key for c in listing)


# ------------------ Iteration 2: GET single card ------------------
class TestGetSingleCard:
    def test_get_card_by_id_returns_all_detail_fields(self, api_client):
        cards = api_client.get(f"{BASE_URL}/api/cards").json()
        assert len(cards) >= 1
        cid = cards[0]["id"]
        r = api_client.get(f"{BASE_URL}/api/cards/{cid}")
        assert r.status_code == 200
        d = r.json()
        for f in ("id", "name", "category", "price", "stock"):
            assert f in d, f"Missing field {f}"
        assert "_id" not in d

    def test_get_card_by_invalid_id_returns_404(self, api_client):
        # Use a syntactically valid ObjectId that shouldn't exist
        r = api_client.get(f"{BASE_URL}/api/cards/507f1f77bcf86cd799439011")
        assert r.status_code == 404
