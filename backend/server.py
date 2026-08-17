from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Header, Depends
from fastapi.responses import Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import urllib.parse
import requests
from pathlib import Path
from pydantic import BaseModel, BeforeValidator
from typing import List, Optional, Annotated
from datetime import datetime, timezone
from bson import ObjectId


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'pokeshop2024')

# ---------------------------------------------------------------------------
# Object Storage
# ---------------------------------------------------------------------------
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "g-pokeshop"
storage_key = None


def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    global storage_key
    key = init_storage()
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key},
        timeout=60,
    )
    if resp.status_code == 503:
        storage_key = None
        key = init_storage()
        resp = requests.get(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key},
            timeout=60,
        )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------------------------------------------------------------------------
# Model helpers
# ---------------------------------------------------------------------------
def _validate_object_id(v):
    return str(v)


PyObjectId = Annotated[str, BeforeValidator(_validate_object_id)]


def now_iso():
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ------------------------------ Models -------------------------------------
class CategoryCreate(BaseModel):
    key: str
    name: str
    image_url: Optional[str] = None
    order: int = 0


class CardCreate(BaseModel):
    name: str
    category: str
    price: float
    description: Optional[str] = ""
    element: Optional[str] = ""
    rarity: Optional[str] = ""
    stock: int = 1
    image_path: Optional[str] = None
    image_url: Optional[str] = None


class OrderItem(BaseModel):
    card_id: Optional[str] = None
    name: str
    price: float
    quantity: int


class OrderCreate(BaseModel):
    buyer_name: str
    buyer_phone: str
    shipping_address: str
    note: Optional[str] = ""
    items: List[OrderItem]


class Settings(BaseModel):
    whatsapp_number: str
    store_name: str = "G Pokeshop"
    store_note: str = ""


class AdminLogin(BaseModel):
    password: str


# --------------------------- Auth dependency -------------------------------
async def require_admin(x_admin_password: Optional[str] = Header(None)):
    if x_admin_password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Kata sandi admin salah")
    return True


def serialize(doc):
    doc = dict(doc)
    doc["id"] = str(doc.pop("_id"))
    return doc


def public_image_url(image_path: Optional[str]):
    if not image_path:
        return None
    return f"/api/files/{image_path}"


def resolve_image(c: dict):
    """Ensure a displayable image_url. Uploaded images take priority."""
    if c.get("image_path"):
        c["image_url"] = public_image_url(c["image_path"])
    return c


# ------------------------------ Seeding ------------------------------------
DEFAULT_CATEGORIES = [
    {"key": "pokemon", "name": "Pokemon", "order": 1,
     "image_url": "https://images.pexels.com/photos/37743087/pexels-photo-37743087.png"},
    {"key": "trainer", "name": "Trainer", "order": 2,
     "image_url": "https://images.unsplash.com/photo-1613771404721-1f92d799e49f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzB8MHwxfHNlYXJjaHwxfHxwb2tlbW9uJTIwdHJhaW5lciUyMGNhcmR8ZW58MHx8fHwxNzg2NjI5MjY1fDA&ixlib=rb-4.1.0&q=85"},
    {"key": "energy", "name": "Energy", "order": 3,
     "image_url": "https://images.unsplash.com/photo-1613771404784-3a5686aa2be3?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2OTF8MHwxfHNlYXJjaHwxfHxwb2tlbW9uJTIwZW5lcmd5JTIwY2FyZHxlbnwwfHx8fDE3ODY2MjkyNjR8MA&ixlib=rb-4.1.0&q=85"},
    {"key": "other", "name": "Other", "order": 4,
     "image_url": "https://images.pexels.com/photos/12576960/pexels-photo-12576960.jpeg"},
]

DEFAULT_CARDS = [
    {"name": "Charizard", "category": "pokemon", "price": 250000, "element": "Fire",
     "rarity": "Rare Holo", "stock": 3, "description": "Kartu Charizard klasik yang legendaris.",
     "image_url": "https://images.pexels.com/photos/37743087/pexels-photo-37743087.png"},
    {"name": "Pikachu", "category": "pokemon", "price": 120000, "element": "Electric",
     "rarity": "Common", "stock": 8, "description": "Maskot Pokemon paling ikonik.",
     "image_url": "https://images.pexels.com/photos/12576960/pexels-photo-12576960.jpeg"},
    {"name": "Professor's Research", "category": "trainer", "price": 45000, "element": "Trainer",
     "rarity": "Uncommon", "stock": 12, "description": "Kartu trainer untuk menarik kartu tambahan.",
     "image_url": "https://images.unsplash.com/photo-1613771404721-1f92d799e49f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzB8MHwxfHNlYXJjaHwxfHxwb2tlbW9uJTIwdHJhaW5lciUyMGNhcmR8ZW58MHx8fHwxNzg2NjI5MjY1fDA&ixlib=rb-4.1.0&q=85"},
    {"name": "Fire Energy", "category": "energy", "price": 15000, "element": "Fire",
     "rarity": "Common", "stock": 30, "description": "Energy dasar untuk Pokemon tipe api.",
     "image_url": "https://images.unsplash.com/photo-1613771404784-3a5686aa2be3?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2OTF8MHwxfHNlYXJjaHwxfHxwb2tlbW9uJTIwZW5lcmd5JTIwY2FyZHxlbnwwfHx8fDE3ODY2MjkyNjR8MA&ixlib=rb-4.1.0&q=85"},
]


async def seed_data():
    if await db.categories.count_documents({}) == 0:
        await db.categories.insert_many([dict(c) for c in DEFAULT_CATEGORIES])
        logger.info("Seeded default categories")
    if await db.cards.count_documents({}) == 0:
        for c in DEFAULT_CARDS:
            c = dict(c)
            c["created_at"] = now_iso()
            await db.cards.insert_one(c)
        logger.info("Seeded default cards")
    if await db.settings.count_documents({}) == 0:
        await db.settings.insert_one({
            "whatsapp_number": "6281220587100",
            "store_name": "G Pokeshop",
            "store_note": "Terima kasih sudah berbelanja di G Pokeshop!",
        })
        logger.info("Seeded settings")


# ------------------------------ Routes -------------------------------------
@api_router.get("/")
async def root():
    return {"message": "G Pokeshop API"}


@api_router.post("/admin/login")
async def admin_login(body: AdminLogin):
    if body.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Kata sandi salah")
    return {"success": True}


@api_router.get("/categories")
async def get_categories():
    cats = await db.categories.find().sort("order", 1).to_list(100)
    return [serialize(c) for c in cats]


@api_router.post("/categories")
async def create_category(body: CategoryCreate, _: bool = Depends(require_admin)):
    doc = body.dict()
    res = await db.categories.insert_one(doc)
    created = await db.categories.find_one({"_id": res.inserted_id})
    return serialize(created)


@api_router.delete("/categories/{cat_id}")
async def delete_category(cat_id: str, _: bool = Depends(require_admin)):
    await db.categories.delete_one({"_id": ObjectId(cat_id)})
    return {"success": True}


@api_router.get("/cards")
async def get_cards(category: Optional[str] = None):
    query = {}
    if category:
        query["category"] = category
    cards = await db.cards.find(query).sort("created_at", -1).to_list(500)
    return [resolve_image(serialize(c)) for c in cards]


@api_router.get("/cards/{card_id}")
async def get_card(card_id: str):
    c = await db.cards.find_one({"_id": ObjectId(card_id)})
    if not c:
        raise HTTPException(status_code=404, detail="Kartu tidak ditemukan")
    return resolve_image(serialize(c))


@api_router.post("/cards")
async def create_card(body: CardCreate, _: bool = Depends(require_admin)):
    doc = body.dict()
    doc["created_at"] = now_iso()
    res = await db.cards.insert_one(doc)
    created = await db.cards.find_one({"_id": res.inserted_id})
    return resolve_image(serialize(created))


@api_router.put("/cards/{card_id}")
async def update_card(card_id: str, body: CardCreate, _: bool = Depends(require_admin)):
    await db.cards.update_one({"_id": ObjectId(card_id)}, {"$set": body.dict()})
    updated = await db.cards.find_one({"_id": ObjectId(card_id)})
    if not updated:
        raise HTTPException(status_code=404, detail="Kartu tidak ditemukan")
    return resolve_image(serialize(updated))


@api_router.delete("/cards/{card_id}")
async def delete_card(card_id: str, _: bool = Depends(require_admin)):
    await db.cards.delete_one({"_id": ObjectId(card_id)})
    return {"success": True}


@api_router.post("/upload")
async def upload_image(file: UploadFile = File(...), _: bool = Depends(require_admin)):
    data = await file.read()
    ext = (file.filename or "img.jpg").split(".")[-1].lower()
    if ext not in ("jpg", "jpeg", "png", "webp", "gif"):
        ext = "jpg"
    path = f"{APP_NAME}/uploads/cards/{uuid.uuid4()}.{ext}"
    content_type = file.content_type or "image/jpeg"
    await run_in_threadpool(put_object, path, data, content_type)
    return {"image_path": path, "image_url": public_image_url(path)}


@api_router.get("/files/{path:path}")
async def serve_file(path: str):
    try:
        content, content_type = await run_in_threadpool(get_object, path)
    except Exception:
        raise HTTPException(status_code=404, detail="Gambar tidak ditemukan")
    return Response(content=content, media_type=content_type,
                    headers={"Cache-Control": "public, max-age=86400"})


@api_router.get("/settings")
async def get_settings():
    s = await db.settings.find_one()
    if not s:
        return {"whatsapp_number": "6281220587100", "store_name": "G Pokeshop", "store_note": ""}
    return serialize(s)


@api_router.put("/settings")
async def update_settings(body: Settings, _: bool = Depends(require_admin)):
    s = await db.settings.find_one()
    if s:
        await db.settings.update_one({"_id": s["_id"]}, {"$set": body.dict()})
    else:
        await db.settings.insert_one(body.dict())
    updated = await db.settings.find_one()
    return serialize(updated)


def normalize_wa(number: str) -> str:
    n = "".join(ch for ch in number if ch.isdigit())
    if n.startswith("0"):
        n = "62" + n[1:]
    return n


@api_router.post("/orders")
async def create_order(body: OrderCreate):
    settings = await db.settings.find_one()
    wa_number = normalize_wa(settings["whatsapp_number"] if settings else "081220587100")
    store_name = settings.get("store_name", "G Pokeshop") if settings else "G Pokeshop"

    total = sum(i.price * i.quantity for i in body.items)
    order_doc = body.dict()
    order_doc["total"] = total
    order_doc["created_at"] = now_iso()
    order_doc["status"] = "pending"
    res = await db.orders.insert_one(order_doc)

    lines = [f"*Pesanan Baru - {store_name}*", ""]
    lines.append(f"Nama: {body.buyer_name}")
    lines.append(f"No. HP: {body.buyer_phone}")
    lines.append(f"Alamat: {body.shipping_address}")
    if body.note:
        lines.append(f"Catatan: {body.note}")
    lines.append("")
    lines.append("*Kartu dipesan:*")
    for i in body.items:
        subtotal = f"{int(i.price * i.quantity):,}".replace(",", ".")
        lines.append(f"- {i.name} x{i.quantity} = Rp {subtotal}")
    lines.append("")
    total_fmt = f"{int(total):,}".replace(",", ".")
    lines.append(f"*Total: Rp {total_fmt}*")
    message = "\n".join(lines)

    wa_link = f"https://wa.me/{wa_number}?text={urllib.parse.quote(message)}"

    return {"order_id": str(res.inserted_id), "total": total, "whatsapp_link": wa_link}


@api_router.get("/orders")
async def list_orders(_: bool = Depends(require_admin)):
    orders = await db.orders.find().sort("created_at", -1).to_list(500)
    return [serialize(o) for o in orders]


ORDER_STATUSES = ["pending", "dikirim", "selesai"]


class OrderStatusUpdate(BaseModel):
    status: str


@api_router.put("/orders/{order_id}/status")
async def update_order_status(order_id: str, body: OrderStatusUpdate, _: bool = Depends(require_admin)):
    if body.status not in ORDER_STATUSES:
        raise HTTPException(status_code=400, detail="Status tidak valid")
    result = await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": {"status": body.status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan")
    updated = await db.orders.find_one({"_id": ObjectId(order_id)})
    return serialize(updated)


# ------------------------------ Trades -------------------------------------
TRADE_STATUSES = ["pending", "diterima", "ditolak", "selesai"]


class TradeCreate(BaseModel):
    buyer_name: str
    buyer_phone: str
    wanted_card_id: Optional[str] = None
    wanted_card_name: str
    offered_card_name: str
    offered_card_category: Optional[str] = ""
    offered_card_condition: Optional[str] = ""
    offered_card_image_path: Optional[str] = None
    note: Optional[str] = ""


class TradeStatusUpdate(BaseModel):
    status: str


@api_router.post("/trade-upload")
async def trade_upload(file: UploadFile = File(...)):
    """Public upload for a buyer's offered-card photo (images only)."""
    data = await file.read()
    ext = (file.filename or "img.jpg").split(".")[-1].lower()
    if ext not in ("jpg", "jpeg", "png", "webp", "gif"):
        ext = "jpg"
    path = f"{APP_NAME}/uploads/trades/{uuid.uuid4()}.{ext}"
    content_type = file.content_type or "image/jpeg"
    await run_in_threadpool(put_object, path, data, content_type)
    return {"image_path": path, "image_url": public_image_url(path)}


@api_router.post("/trades")
async def create_trade(body: TradeCreate):
    settings = await db.settings.find_one()
    wa_number = normalize_wa(settings["whatsapp_number"] if settings else "081220587100")
    store_name = settings.get("store_name", "G Pokeshop") if settings else "G Pokeshop"

    trade_doc = body.dict()
    trade_doc["created_at"] = now_iso()
    trade_doc["status"] = "pending"
    res = await db.trades.insert_one(trade_doc)

    lines = [f"*Permintaan Tukar Kartu - {store_name}*", ""]
    lines.append(f"Nama: {body.buyer_name}")
    lines.append(f"No. HP: {body.buyer_phone}")
    lines.append("")
    lines.append(f"Kartu yang diinginkan: {body.wanted_card_name}")
    lines.append(f"Kartu yang ditawarkan: {body.offered_card_name}")
    if body.offered_card_category:
        lines.append(f"Kategori: {body.offered_card_category}")
    if body.offered_card_condition:
        lines.append(f"Kondisi: {body.offered_card_condition}")
    if body.offered_card_image_path:
        lines.append("(Foto kartu terlampir di aplikasi)")
    if body.note:
        lines.append(f"Catatan: {body.note}")
    message = "\n".join(lines)

    wa_link = f"https://wa.me/{wa_number}?text={urllib.parse.quote(message)}"
    return {"trade_id": str(res.inserted_id), "whatsapp_link": wa_link}


@api_router.get("/trades")
async def list_trades(_: bool = Depends(require_admin)):
    trades = await db.trades.find().sort("created_at", -1).to_list(500)
    return [resolve_trade_image(serialize(t)) for t in trades]


def resolve_trade_image(t: dict):
    if t.get("offered_card_image_path"):
        t["offered_card_image_url"] = public_image_url(t["offered_card_image_path"])
    return t


@api_router.put("/trades/{trade_id}/status")
async def update_trade_status(trade_id: str, body: TradeStatusUpdate, _: bool = Depends(require_admin)):
    if body.status not in TRADE_STATUSES:
        raise HTTPException(status_code=400, detail="Status tidak valid")
    result = await db.trades.update_one({"_id": ObjectId(trade_id)}, {"$set": {"status": body.status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Permintaan tukar tidak ditemukan")
    updated = await db.trades.find_one({"_id": ObjectId(trade_id)})
    return resolve_trade_image(serialize(updated))


# ------------------------------ Wiring -------------------------------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    try:
        await seed_data()
    except Exception as e:
        logger.error(f"Seed error: {e}")
    try:
        await run_in_threadpool(init_storage)
        logger.info("Object storage initialized")
    except Exception as e:
        logger.error(f"Storage init error: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
