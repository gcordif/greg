# G Pokeshop — PRD

## Original Problem Statement
Build a mobile app for selling Pokemon cards with 5 screens: (1) Welcome + "Buy a Card" button, (2) Category selection, (3) Card list in chosen category, (4) Payment/checkout, (5) Thank you. Orange Pokemon theme. Admin can input their own images & text (add/edit/delete cards). Categories: Trainer, Pokemon, Energy, Other — each card element separated. App name "G Pokeshop". Orders go to WhatsApp 081220587100. Buyer fills shipping address at checkout.

## Architecture
- **Frontend**: Expo Router (stack), React Native, expo-image, expo-linear-gradient, reanimated, react-native-keyboard-controller, expo-image-picker.
- **Backend**: FastAPI + MongoDB (motor). Collections: categories, cards, orders, settings.
- **Image storage**: Emergent Object Storage (admin uploads → `/api/files/{path}`).
- **Auth**: Simple admin password gate via `X-Admin-Password` header (env `ADMIN_PASSWORD`).

## User Personas
- **Buyer**: browses categories, adds cards to cart, checks out, order sent to store WhatsApp.
- **Admin (shop owner)**: password-protected panel to manage cards (image + text), edit WhatsApp number & store info.

## Core Requirements (static)
- 5-screen buyer flow with orange/Pokemon playful theme.
- Category-based catalog (Pokemon, Trainer, Energy, Other).
- Cart + checkout form (name, phone, shipping address, note, quantity).
- Order → prefilled WhatsApp deep link to owner number.
- Admin CRUD for cards with direct image upload.
- Editable store settings (WhatsApp number, store name/note).

## Implemented (2026-08-13)
- Welcome, Categories, CardList, Checkout, ThankYou, Admin screens.
- Backend endpoints: categories, cards (+filter), card CRUD (admin), upload/serve image, settings get/update (admin), orders (WhatsApp link), admin login.
- Seed data: 4 categories, 4 sample cards, default settings (WA 6281220587100).
- Cart context + toast notifications, keyboard-aware forms.
- Tested: backend 15/15 pytest, frontend end-to-end Playwright — all pass.

## Credentials
- Admin password: `pokeshop2024` (backend `.env` ADMIN_PASSWORD).

## Backlog (prioritized)
- P1: Order history view inside Admin panel (endpoint exists: GET /api/orders).
- P1: Add/manage categories from Admin UI (backend endpoints exist).
- P2: Card detail screen with full description/element breakdown.
- P2: Search & sort within category.
- P2: Multiple images per card / zoom.

## Next Tasks
- Surface order list in Admin.
- Category management UI.
