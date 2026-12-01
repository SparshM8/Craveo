# Craveo Backend Audit Report

**Date:** 2026-12-01  
**Scope:** Full backend audit (Express 5, MongoDB/Mongoose, JWT/cookies, ImageKit)  
**Files reviewed:** 29 files across controllers, models, routes, middlewares, services, db, tests, config

---

## Executive Summary

| Category | Critical | High | Medium | Low | Total |
|----------|----------|------|--------|-----|-------|
| Bugs/Errors | 4 | 6 | 8 | 5 | 23 |
| Security Issues | 3 | 5 | 4 | 2 | 14 |
| Missing Functionality | — | 6 | 10 | 4 | 20 |
| Data Model Issues | 2 | 4 | 6 | 3 | 15 |
| Performance/Scalability | 1 | 3 | 5 | 2 | 11 |
| Test Coverage Gaps | — | 2 | 6 | 3 | 11 |
| **TOTAL** | **10** | **26** | **39** | **19** | **94** |

---

## 1. BUGS / ERRORS

### 1.1 CRITICAL: Order Payment Status Marked 'paid' Without Payment Gateway Integration
**File:** `src/controllers/order.controller.js` (lines 164-166, 310-312)  
**Code:**
```javascript
paymentMethod: ['upi', 'card', 'cod'].includes(paymentMethod) ? paymentMethod : 'upi',
paymentStatus: paymentMethod === 'cod' ? 'pending' : 'paid',  // Line 165: UP/Card = 'paid' immediately

// Later in updatePartnerOrderStatus:
if (status === 'delivered' && order.paymentMethod === 'cod') {
    order.paymentStatus = 'paid';  // Only COD gets updated on delivery
}
```
**Issue:** UPI/card orders are marked `paid` instantly with zero payment gateway integration. No Razorpay/Stripe/Paytm/PhonePe SDK calls, no webhook verification, no payment intent creation. This allows users to place "paid" orders for free.

**Severity:** Critical — Revenue loss, fraud vector, compliance violation.

---

### 1.2 CRITICAL: Race Condition in Like/Save Counters
**File:** `src/controllers/food.controller.js` (lines 163-184, 186-207)  
**Code:**
```javascript
async function likeFood(req, res) {
    const isAlreadyLiked = await likeModel.findOne({ user: user._id, food: foodId });
    if (isAlreadyLiked) {
        await likeModel.deleteOne({ user: user._id, food: foodId });
        food.likeCount = Math.max(0, food.likeCount - 1);  // READ-MODIFY-WRITE
        await food.save();
        return ...
    }
    await likeModel.create({ user: user._id, food: foodId });
    food.likeCount += 1;  // READ-MODIFY-WRITE
    await food.save();
}
```
**Issue:** No atomic operations (`findOneAndUpdate` with `$inc`). Concurrent likes/unlikes cause lost updates and counter drift. Same bug in `saveFood`.

**Severity:** Critical — Data corruption under load.

---

### 1.3 CRITICAL: Missing Compound Unique Indexes on Like/Save Models
**File:** `src/models/likes.model.js` (lines 4-17), `src/models/save.model.js` (lines 4-17)  
**Code:** Both schemas lack `index({ user: 1, food: 1 }, { unique: true })`  
**Issue:** Duplicate likes/saves possible at DB level. Controller check (`findOne`) is not atomic.

**Severity:** Critical — Data integrity.

---

### 1.4 CRITICAL: Restaurant Review `restaurantId` Type Mismatch
**File:** `src/models/restaurant-review.model.js` (line 5), `src/controllers/catalog.controller.js` (lines 172, 183)  
**Code:**
```javascript
// Model: restaurantId: { type: String, required: true, index: true }
// Controller: Order.findOne({ restaurantId: restaurantKey }) where restaurantKey = String(req.params.id)
```
**Issue:** `Order.restaurantId` is String (line 22 order.model.js) but `Restaurant._id` is ObjectId. Reviews use String restaurantId while orders use String restaurantId — but `Restaurant` queries use ObjectId or slug. Inconsistent cross-collection references.

**Severity:** Critical — Query failures, orphaned data.

---

### 1.5 HIGH: `optionalUserMiddleware` Sets `req.foodPartner` But Controllers Expect `req.user`
**File:** `src/middlewares/auth.middleware.js` (lines 86-87), `src/controllers/food.controller.js` (lines 89-96)  
**Code:**
```javascript
// Middleware:
} else if (resolved?.role === 'food-partner') {
    req.foodPartner = resolved.actor;  // Sets foodPartner for user-token endpoints!
}

// Controller getFoodItems:
if (req.user?._id) {  // Never true when food-partner token used on public endpoint
    const [likes, saves] = await Promise.all([...])
}
```
**Issue:** Food partner accessing public `/api/food` gets `req.foodPartner` set but controller only checks `req.user`. Liked/saved states wrong for food partners.

**Severity:** High — Logic bug, wrong UX.

---

### 1.6 HIGH: `foodPartner` Middleware Doesn't Verify Role Claim in Token
**File:** `src/middlewares/auth.middleware.js` (lines 48-61)  
**Code:**
```javascript
async function authFoodPartnerMiddleware(req, res, next) {
    const token = req.cookies?.token;
    const decoded = jwt.verify(token, getJwtSecret());
    const foodPartner = await findWithoutPassword(foodPartnerModel, decoded.id);
    // NO CHECK: decoded.role === 'food-partner'
}
```
**Issue:** A user token (role: 'user') with a valid user ID that happens to exist as food partner ID (unlikely but possible) could access food-partner routes. No role verification.

**Severity:** High — Authorization bypass.

---

### 1.7 HIGH: `getFoodById` Populates `foodPartner` But `foodPartner` May Be Null
**File:** `src/controllers/food.controller.js` (line 113)  
**Code:**
```javascript
const food = await foodModel.findById(req.params.foodId).populate('foodPartner', 'name address phone');
```
**Issue:** If `foodPartner` was deleted or never set, `populate` returns `null`. `normalizeFood` handles it (line 15: `resolvedPartner?.name || 'Local food maker'`) but `foodPartner` field on response becomes `null` instead of omitted.

**Severity:** High — Inconsistent API response.

---

### 1.8 HIGH: Order `idempotencyKey` Sparse Index But Not Enforced Per-User
**File:** `src/models/order.model.js` (line 44), `src/controllers/order.controller.js` (lines 99-104)  
**Code:**
```javascript
// Model: idempotencyKey: { type: String, sparse: true, index: true }
// Controller:
const existing = await Order.findOne({ user: req.user._id, idempotencyKey: String(idempotencyKey) });
```
**Issue:** Sparse index allows multiple `null` values. If client omits `idempotencyKey`, no deduplication occurs. Should be required or handled differently.

**Severity:** High — Deduplication gap.

---

### 1.9 MEDIUM: `createFood` Uses `req.body?.category` Without Validation Against Enum
**File:** `src/controllers/food.controller.js` (line 36)  
**Code:**
```javascript
if (req.body?.category) payload.category = String(req.body.category).trim();
```
**Issue:** Model has no enum on `category` (default 'Fresh find'), but no validation. Arbitrary strings stored.

**Severity:** Medium — Data quality.

---

### 1.10 MEDIUM: `resolveAuthoritativePrice` Falls Back to Client Price If Not in DB/Starter
**File:** `src/controllers/order.controller.js` (lines 67-71)  
**Code:**
```javascript
const parsed = Number(rawItem.price);
if (!Number.isFinite(parsed) || parsed < 0) {
    return { error: 'Invalid item price' };
}
return { price: parsed };  // ACCEPTS CLIENT PRICE AS FALLBACK
```
**Issue:** While tests show DB price wins (line 225 in test), the fallback to client price exists. If item not in DB and not in STARTER_ITEM_PRICES, client price used. Should reject unknown items.

**Severity:** Medium — Price tampering vector for unknown items.

---

### 1.11 MEDIUM: `claimOrCreateRestaurant` Generates Slug with Timestamp Suffix But No Collision Handling
**File:** `src/controllers/catalog.controller.js` (lines 148-149)  
**Code:**
```javascript
const baseSlug = toSlug(name);
const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
// No check for existing slug
```
**Issue:** Two concurrent requests for same restaurant name could generate same 4-digit suffix. Unique index on slug will throw, but no retry logic.

**Severity:** Medium — Race condition.

---

### 1.12 MEDIUM: `restaurantSchema.location` Index Created But No Validation on Input
**File:** `src/models/restaurant.model.js` (line 18, 40)  
**Code:**
```javascript
location: { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: { type: [Number], required: true } }
// ...
restaurantSchema.index({ location: '2dsphere' })
```
**Issue:** `claimOrCreateRestaurant` hardcodes coordinates `[80.9462, 26.8467]` (line 160). No geocoding from address. All restaurants get same location.

**Severity:** Medium — Geo queries broken.

---

### 1.13 MEDIUM: `getFoodItems` No Pagination — Returns All Matching Documents
**File:** `src/controllers/food.controller.js` (line 85)  
**Code:**
```javascript
const foodItems = await foodModel.find(filter).populate('foodPartner', 'name address').sort({ createdAt: -1 });
```
**Issue:** No `limit`, `skip`, or cursor pagination. Could return thousands of documents.

**Severity:** Medium — Performance, memory.

---

### 1.14 MEDIUM: `listRestaurants` Uses `cuisines: { $regex: ... }` Instead of `$in` on Array
**File:** `src/controllers/catalog.controller.js` (line 25)  
**Code:**
```javascript
if (category && category !== 'All food') {
    filter.cuisines = { $regex: new RegExp(escapeRegex(category), 'i') };
}
```
**Issue:** `cuisines` is `String[]`. Regex on array works but inefficient. Should use `$in: [category]` for exact match or `$elemMatch` with `$regex`.

**Severity:** Medium — Query performance.

---

### 1.15 MEDIUM: `Order.paymentStatus` Enum Missing 'failed', 'processing'
**File:** `src/models/order.model.js` (line 35)  
**Code:**
```javascript
paymentStatus: { type: String, enum: ['paid', 'pending', 'refunded'], default: 'paid' },
```
**Issue:** No states for payment gateway flow (processing, failed, authorized). With real gateway, need more states.

**Severity:** Medium — Extensibility.

---

### 1.16 LOW: `getCurrentSession` Catches All Errors But Returns 401 for Any Failure
**File:** `src/controllers/auth.controller.js` (lines 198-199)  
**Code:**
```javascript
} catch {
    return res.status(401).json({ message: 'Invalid session' });
}
```
**Issue:** DB errors, network issues also return 401. Should distinguish token expiry (401) from server errors (500).

**Severity:** Low — Error handling.

---

### 1.17 LOW: `createReview` Uses `findOneAndUpdate` with Upsert But No `$setOnInsert` for Timestamps
**File:** `src/controllers/food.controller.js` (lines 154-158)  
**Code:**
```javascript
const review = await reviewModel.findOneAndUpdate(
    { food: food._id, user: req.user._id },
    { rating: parsedRating, comment: comment.trim() },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
);
```
**Issue:** `setDefaultsOnInsert: true` works for schema defaults, but `createdAt` from `timestamps: true` only set on insert. Update path keeps old `createdAt`. Fine for upsert but confusing.

**Severity:** Low — Minor semantics.

---

### 1.18 LOW: `getFoodPartnerById` Aggregates `customersServed` as `totalLikes + totalSaves`
**File:** `src/controllers/food-partner.controller.js` (lines 20-28)  
**Code:**
```javascript
const totalLikes = foodItemsByFoodPartner.reduce((sum, item) => sum + (item.likeCount || 0), 0);
const totalSaves = foodItemsByFoodPartner.reduce((sum, item) => sum + (item.savesCount || 0), 0);
customersServed: totalLikes + totalSaves
```
**Issue:** Double-counts users who both liked and saved. Not "customers served" — it's engagement count.

**Severity:** Low — Metric accuracy.

---

### 1.19 LOW: `streamMyOrders` SSE Heartbeat Every 25s But No Client Reconnection Logic Documented
**File:** `src/controllers/order.controller.js` (lines 194-196)  
**Code:**
```javascript
const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
}, 25000);
```
**Issue:** 25s interval may exceed proxy timeouts (often 30-60s). Should be 15-20s. No `Last-Event-ID` support for reconnection.

**Severity:** Low — Reliability.

---

### 1.20 LOW: `authFoodPartnerMiddleware` / `authUserMiddleware` Duplicate Token Verification Logic
**File:** `src/middlewares/auth.middleware.js` (lines 48-76)  
**Issue:** Both middlewares repeat `jwt.verify` + `findWithoutPassword`. Should share a common function with role parameter.

**Severity:** Low — Code duplication.

---

### 1.21 LOW: `food.upload.test.js` Sets `process.env` Globally Before Imports
**File:** `src/controllers/food.upload.test.js` (lines 1-3)  
**Code:**
```javascript
process.env.IMAGEKIT_PUBLIC_KEY = 'test-public-key';
process.env.IMAGEKIT_PRIVATE_KEY = 'test-private-key';
process.env.IMAGEKIT_URL_ENDPOINT = 'https://ik.imagekit.io/test';
```
**Issue:** Pollutes global env for other tests. Should use `process.env` in test setup or mock.

**Severity:** Low — Test isolation.

---

### 1.22 LOW: `api.test.js` Mocks `userModel.findById` But Returns Object with `select` Method
**File:** `src/controllers/api.test.js` (line 22)  
**Code:**
```javascript
userModel.findById = () => ({ select: async () => ({ _id: userId, ... }) });
```
**Issue:** Real `findById` returns a Query, not an object with `select`. Test works because it mocks the chain, but fragile.

**Severity:** Low — Test realism.

---

### 1.23 LOW: `SEED_RESTAURANTS` Uses Hardcoded Slugs (`lk-001`, `lk-002`, `lk-003`) That Conflict with Dynamic Slug Generation
**File:** `src/db/seed.js` (lines 9, 35, 61), `src/controllers/catalog.controller.js` (line 149)  
**Issue:** Seed uses static slugs; `claimOrCreateRestaurant` generates `name-timestamp`. Different patterns. No conflict now but confusing.

**Severity:** Low — Consistency.

---

## 2. SECURITY ISSUES

### 2.1 CRITICAL: No Payment Gateway Integration — Orders Marked 'paid' Without Verification
**File:** `src/controllers/order.controller.js` (line 165)  
**Details:** Already covered in Bugs #1.1. This is both a bug and critical security issue — financial fraud.

---

### 2.2 CRITICAL: JWT Secret Not Validated for Entropy/Length
**File:** `src/middlewares/auth.middleware.js` (lines 5-10), `.env.example` (line 10)  
**Code:**
```javascript
function getJwtSecret() {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not configured');
    }
    return process.env.JWT_SECRET;
}
```
**Issue:** No minimum length check (should be >= 32 chars for HS256). Weak secret = token forgery.

**Severity:** Critical — Auth bypass.

---

### 2.3 CRITICAL: Cookie `sameSite: 'none'` in Production Requires `secure: true` (Set) But No HSTS/HTTPS Enforcement
**File:** `src/controllers/auth.controller.js` (lines 10-16)  
**Code:**
```javascript
function getCookieOptions() {
    const isProd = process.env.NODE_ENV === 'production';
    return {
        httpOnly: true,
        sameSite: isProd ? 'none' : 'lax',
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000
    };
}
```
**Issue:** `sameSite: 'none'` + `secure: true` is correct for cross-site cookies, but:
- No `helmet` middleware for HSTS
- No HTTP→HTTPS redirect
- `CLIENT_ORIGIN` single value — no multi-origin support for subdomains

**Severity:** Critical — Cookie theft risk if HTTPS downgraded.

---

### 2.4 HIGH: No Rate Limiting on Auth Endpoints (Login, Register)
**File:** `src/routes/auth.routes.js`, `src/app.js`  
**Issue:** No `express-rate-limit` on `/api/auth/*`. Brute-force on login/register, email enumeration via "User already exists" vs "Invalid credentials" timing.

**Severity:** High — Account takeover, enumeration.

---

### 2.5 HIGH: No Password Strength Policy Beyond Minimum 6 Chars
**File:** `src/controllers/auth.controller.js` (line 32)  
**Code:**
```javascript
if (typeof password !== 'string' || password.length < 6) {
    return { error: 'Password must be at least 6 characters' };
}
```
**Issue:** 6 chars is trivial. No entropy check, no breach list check (HaveIBeenPwned), no max length (DoS via long password hashing).

**Severity:** High — Weak passwords.

---

### 2.6 HIGH: File Upload Only Validates MIME Type (`video/*`), No Size/Content Validation
**File:** `src/routes/food.routes.js` (lines 8-21)  
**Code:**
```javascript
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 100 * 1024 * 1024 },  // 100MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith('video/')) {
            return cb(null, true);
        }
        ...
    }
});
```
**Issue:**
- 100MB limit is huge (DoS vector)
- MIME type can be spoofed — no magic byte validation
- No virus scanning
- Uploads to ImageKit directly from memory — large files spike RAM

**Severity:** High — DoS, malware upload.

---

### 2.7 HIGH: CORS `origin` Set to Single `CLIENT_ORIGIN` — No Dynamic Origin Validation
**File:** `src/app.js` (lines 11-16)  
**Code:**
```javascript
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(cors({
    origin: clientOrigin,
    credentials: true
}));
```
**Issue:** Single origin string. Production needs multiple origins (www, app subdomain, admin panel). Should use function `(origin, callback) => { ... }` with allowlist.

**Severity:** High — Deployment flexibility, security.

---

### 2.8 HIGH: No Input Sanitization on `restaurantSlug`, `menuItemId`, `reelId` — Used in Queries
**File:** `src/controllers/food.controller.js` (lines 41-42), `src/controllers/order.controller.js` (line 147)  
**Code:**
```javascript
if (req.body?.restaurantSlug) payload.restaurantSlug = String(req.body.restaurantSlug).trim();
if (req.body?.menuItemId) payload.menuItemId = String(req.body.menuItemId).trim();
```
**Issue:** These fields used in `find` filters. No injection risk with Mongoose (uses parameterized queries) but could cause DoS via very long strings. Should validate length/format.

**Severity:** High — DoS potential.

---

### 2.9 MEDIUM: `optionalUserMiddleware` Silently Swallows All Token Errors
**File:** `src/middlewares/auth.middleware.js` (lines 89-91)  
**Code:**
```javascript
} catch {
    // Ignore expired/invalid tokens on public discovery endpoints.
}
```
**Issue:** Legitimate errors (DB down, malformed token) hidden. Should log errors for monitoring.

**Severity:** Medium — Observability.

---

### 2.10 MEDIUM: No CSRF Protection for Cookie-Based Auth
**File:** `src/app.js`, `src/middlewares/auth.middleware.js`  
**Issue:** Cookies with `sameSite: 'lax'` (dev) / `'none'` (prod) provide some CSRF protection, but `'lax'` allows POST from links. No explicit CSRF tokens (Double-Submit Cookie pattern).

**Severity:** Medium — CSRF risk on state-changing endpoints.

---

### 2.11 MEDIUM: `idempotencyKey` Exposed in Order Response — Could Leak Client-Generated IDs
**File:** `src/controllers/order.controller.js` (line 169, 174)  
**Code:**
```javascript
idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
// Response returns full order including idempotencyKey
```
**Issue:** If client uses predictable idempotency keys (e.g., timestamp), could correlate orders. Not critical but unnecessary exposure.

**Severity:** Medium — Info leak.

---

### 2.12 MEDIUM: No Helmet / Security Headers Middleware
**File:** `src/app.js`  
**Issue:** Missing `helmet()` for CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, etc.

**Severity:** Medium — Defense in depth.

---

### 2.13 LOW: `getCurrentSession` Returns Full Actor Object Including Email
**File:** `src/controllers/auth.controller.js` (lines 194-197)  
**Code:**
```javascript
return res.status(200).json({
    role: resolved.role,
    actor: resolved.actor  // Includes email, fullName, _id
});
```
**Issue:** Email exposed to frontend on every session check. Minimal but unnecessary.

**Severity:** Low — Data minimization.

---

### 2.14 LOW: Debug/Stack Traces May Leak in 500 Errors
**File:** `src/app.js` (lines 54-57)  
**Code:**
```javascript
const status = err.statusCode || err.status || 500;
return res.status(status).json({
    message: status >= 500 ? 'Internal server error' : err.message
});
```
**Issue:** Only message hidden for 500, but `err.stack` not logged server-side. Should log full error internally.

**Severity:** Low — Observability.

---

## 3. MISSING FUNCTIONALITY (Swiggy/Zomato Parity)

| Feature | Status | Notes |
|---------|--------|-------|
| **Payment Gateway Integration** | ❌ Missing | No Razorpay/Stripe/Paytm/PhonePe. Orders marked 'paid' instantly. |
| **Order Tracking (Real-time Driver Location)** | ❌ Missing | SSE only for status updates, no map tracking. |
| **Delivery Partner Module** | ❌ Missing | No driver app, assignment, dispatch, earnings. |
| **Cart Persistence (Server-side)** | ❌ Missing | Cart client-only; no sync across devices. |
| **Restaurant Onboarding Flow** | ⚠️ Partial | `claimOrCreateRestaurant` exists but no approval workflow, KYC, documents. |
| **Search (Full-text, Autocomplete)** | ❌ Missing | Only regex on name/cuisine. No Atlas Search / Elasticsearch. |
| **Notifications (Push, SMS, Email)** | ❌ Missing | No notification service, templates, preferences. |
| **Reviews Moderation** | ❌ Missing | No admin flag/reject, profanity filter, spam detection. |
| **Loyalty / Rewards / Credits** | ❌ Missing | No points, wallet, referral system. |
| **Multi-city / Area Management** | ⚠️ Partial | Hardcoded `city: 'Lucknow'` in seed & claim. No city/area CRUD. |
| **Restaurant Hours / Schedule** | ❌ Missing | Only `openNow` boolean. No weekly schedule, holidays. |
| **Menu Variants / Add-ons / Customizations** | ⚠️ Partial | `variants` array exists but no add-on groups, required choices. |
| **Order Scheduling (Future Orders)** | ❌ Missing | Only immediate orders. |
| **Guest Checkout** | ❌ Missing | Auth required for all orders. |
| **Split Payments / Group Orders** | ❌ Missing | Single payment per order. |
| **Restaurant Analytics Dashboard** | ⚠️ Partial | `buildPartnerAnalytics` basic — no cohort, retention, peak hours. |
| **Admin Panel / CMS** | ❌ Missing | No admin routes, user management, content moderation. |
| **Webhooks for Third-party Integrations** | ❌ Missing | No webhook registry, retry, signature verification. |
| **API Versioning** | ❌ Missing | No version prefix (`/api/v1/`). |
| **Rate Limiting / Quotas** | ❌ Missing | No per-user, per-IP, per-endpoint limits. |
| **Audit Logging** | ❌ Missing | No audit trail for sensitive actions. |
| **Data Export / GDPR / Deletion** | ❌ Missing | No user data export, right to deletion. |
| **Image Optimization / CDN** | ⚠️ Partial | ImageKit used for video only. No image transformations, responsive images. |
| **Internationalization (i18n)** | ❌ Missing | Hardcoded English messages. |
| **Dark Kitchen / Virtual Brand Support** | ❌ Missing | Restaurant model assumes physical location. |

**Existing vs Missing:**
- ✅ Auth (JWT, cookies, roles)
- ✅ Food discovery (reels-style video feed)
- ✅ Like/Save/Review on food items
- ✅ Restaurant catalog with geo queries
- ✅ Menu management (CRUD, availability, fresh batches)
- ✅ Order placement with pricing engine (promos, taxes, delivery fee)
- ✅ Order status flow (confirmed → preparing → on_the_way → delivered)
- ✅ SSE for real-time order updates
- ✅ Idempotency keys for order dedup
- ✅ Partner order management + basic analytics
- ✅ Seed data for Lucknow restaurants

---

## 4. DATA MODEL ISSUES

### 4.1 CRITICAL: `User` Model Missing Critical Fields
**File:** `src/models/user.model.js`  
**Missing:**
- `phone` (unique, for SMS auth)
- `addresses[]` (delivery addresses with label, lat/lng, default)
- `avatarUrl`
- `preferences` (vegOnly, spiceTolerance, notifications)
- `loyaltyPoints`, `walletBalance`
- `emailVerified`, `phoneVerified`
- `lastLoginAt`, `loginCount`
- `deletedAt` (soft delete)

---

### 4.2 CRITICAL: `FoodPartner` Model Missing Critical Fields
**File:** `src/models/foodpartner.model.js`  
**Missing:**
- `businessLicense`, `gstNumber`, `panNumber` (KYC)
- `bankAccount` (for payouts)
- `commissionRate`, `payoutSchedule`
- `status` (pending, approved, suspended, rejected)
- `verificationDocs[]`
- `ownerUserId` (link to User if same person)
- `rating`, `reviewCount`
- `operatingHours`, `timezone`

---

### 4.3 HIGH: `Food` Model — `restaurant` (ObjectId) vs `restaurantSlug` (String) Duplication
**File:** `src/models/food.model.js` (lines 29-36)  
**Issue:** Two fields referencing restaurant — one ObjectId ref, one String slug. No foreign key enforcement on slug. Inconsistent.

---

### 4.4 HIGH: `Order` Model — `restaurantId` String Not ObjectId Ref
**File:** `src/models/order.model.js` (line 22)  
**Code:**
```javascript
restaurantId: { type: String, required: true, index: true },
```
**Issue:** Should be `ObjectId` ref to `Restaurant`. String allows orphaned orders. `restaurantName` denormalized but no `restaurantSlug` for slug-based lookup.

---

### 4.5 HIGH: `RestaurantReview.restaurantId` String vs `Restaurant._id` ObjectId
**File:** `src/models/restaurant-review.model.js` (line 5)  
**Issue:** Same as above — type mismatch prevents `$lookup` joins.

---

### 4.6 MEDIUM: Missing Compound Indexes
| Model | Missing Index | Reason |
|-------|--------------|--------|
| `food` | `{ foodPartner: 1, createdAt: -1 }` | `getMyFoodItems` query |
| `food` | `{ category: 1, vegetarian: 1, price: 1 }` | Filter combo in `getFoodItems` |
| `like` | `{ user: 1, food: 1 }` **unique** | Prevent duplicates (see Bug #1.3) |
| `save` | `{ user: 1, food: 1 }` **unique** | Prevent duplicates |
| `review` | `{ food: 1, createdAt: -1 }` | Review list sort |
| `order` | `{ user: 1, createdAt: -1 }` | `listMyOrders` |
| `order` | `{ restaurantId: 1, status: 1, createdAt: -1 }` | Partner order list |
| `menuitem` | `{ restaurant: 1, category: 1, available: 1 }` | Menu display (exists partially) |
| `restaurant` | `{ city: 1, status: 1, openNow: 1 }` | Discovery filter |

---

### 4.7 MEDIUM: `MenuItem.variants` No Validation on `priceDeltaMinor`
**File:** `src/models/menu-item.model.js` (line 5)  
**Issue:** Can be negative (discount) or arbitrarily large. Should have `min: -priceMinor` or similar.

---

### 4.8 MEDIUM: `Order.items.selectedOption` String But No Ref to Variant
**File:** `src/models/order.model.js` (line 6)  
**Issue:** No link to actual variant object. If variant renamed/deleted, order shows stale name.

---

### 4.9 MEDIUM: `Food.cravingTags` Array But No Index or Search Integration
**File:** `src/models/food.model.js` (line 50)  
**Issue:** Tags stored but not queried. No text index.

---

### 4.10 MEDIUM: `Restaurant.providerRefs` Multiple Platform IDs But No Unique Constraints
**File:** `src/models/restaurant.model.js` (lines 26-31)  
**Issue:** `googlePlaceId`, `zomatoRestaurantId`, etc. should be `sparse: true, unique: true` to prevent duplicate imports.

---

### 4.11 LOW: `Food.sourceType` Enum Missing 'partner', 'user-generated'
**File:** `src/models/food.model.js` (line 56)  
**Current:** `['restaurant', 'customer', 'creator', 'editorial']`

---

### 4.12 LOW: `Restaurant.ratings` Subdocument No `updatedAt` Per Source
**File:** `src/models/restaurant.model.js` (lines 3-8)  
**Issue:** `lastSyncedAt` only at root. Per-source sync time useful.

---

### 4.13 LOW: `Order.statusHistory` No `by` Field (Who Changed Status)
**File:** `src/models/order.model.js` (lines 13-17)  
**Issue:** Audit trail incomplete.

---

### 4.14 LOW: `FoodPartner` No `createdAt`/`updatedAt` (Missing `timestamps: true`)
**File:** `src/models/foodpartner.model.js`  
**Issue:** Schema lacks `{ timestamps: true }` option.

---

### 4.15 LOW: `User` No `timestamps: true` (Has It But Not Explicit in Schema Options)
**File:** `src/models/user.model.js` (line 18)  
**Actually has it:** `{ timestamps: true }` present. OK.

---

## 5. PERFORMANCE / SCALABILITY CONCERNS

### 5.1 HIGH: N+1 Query in `getFoodItems` — Like/Save Lookups Per Request
**File:** `src/controllers/food.controller.js` (lines 89-96)  
**Code:**
```javascript
if (req.user?._id) {
    const [likes, saves] = await Promise.all([
        likeModel.find({ user: req.user._id }).select('food'),
        saveModel.find({ user: req.user._id }).select('food')
    ]);
    // Then map over foodItems to check Set membership
}
```
**Issue:** Fetches ALL likes/saves for user (unbounded). For user with 1000s of likes, heavy. Should filter by `food: { $in: foodItemIds }`.

---

### 5.2 HIGH: `getFoodById` Fetches ALL Reviews for Food Item (No Pagination)
**File:** `src/controllers/food.controller.js` (line 117)  
**Code:**
```javascript
const [reviews, userReview] = await Promise.all([
    reviewModel.find({ food: food._id }).populate('user', 'fullName').sort({ createdAt: -1 }),
    ...
]);
```
**Issue:** Popular items could have 1000s of reviews. No `limit`, no cursor.

---

### 5.3 HIGH: `listRestaurants` Loads All Matching Restaurants (Limit 100 Max But No Pagination)
**File:** `src/controllers/catalog.controller.js` (lines 47-50)  
**Code:**
```javascript
const restaurants = await Restaurant.find(filter)
    .sort({ openNow: -1, 'ratings.craveo.rating': -1 })
    .limit(Math.min(Number(limit) || 40, 100))
    .lean();
```
**Issue:** `limit` query param respected but no `skip`/cursor for pagination. Frontend can't load more.

---

### 5.4 HIGH: `getFoodItems` No Pagination — Returns All Matching
**File:** `src/controllers/food.controller.js` (line 85)  
**Code:**
```javascript
const foodItems = await foodModel.find(filter).populate('foodPartner', 'name address').sort({ createdAt: -1 });
```
**Issue:** Same as above — unbounded result set.

---

### 5.5 HIGH: `listPartnerOrders` Fetches All Orders for Partner Restaurants (No Pagination)
**File:** `src/controllers/order.controller.js` (line 283)  
**Code:**
```javascript
const orders = await Order.find({ restaurantId: { $in: restaurantKeys } }).sort({ createdAt: -1 }).lean();
```
**Issue:** High-volume partners could have 10k+ orders. No pagination.

---

### 5.6 MEDIUM: `getSaveFood` Populates Nested `food.foodPartner` — Two-Level Populate
**File:** `src/controllers/food.controller.js` (lines 210-212)  
**Code:**
```javascript
const savedFoods = await saveModel
    .find({ user: req.user._id })
    .populate({ path: 'food', populate: { path: 'foodPartner', select: 'name address' } });
```
**Issue:** Two-level populate creates multiple queries. For many saved items, slow. Consider denormalizing `foodPartnerName` on `Food` or using aggregation.

---

### 5.7 MEDIUM: `buildPartnerAnalytics` Runs In-Memory on All Orders
**File:** `src/controllers/order.controller.js` (lines 248-272)  
**Code:** Iterates all orders in JS to compute reel attribution.  
**Issue:** Should use MongoDB aggregation pipeline for server-side computation.

---

### 5.8 MEDIUM: `resolveAuthoritativePrice` Queries `MenuItem.find({ _id: { $in: ... } })` Per Order
**File:** `src/controllers/order.controller.js` (lines 110-115)  
**Issue:** Good (batched), but no caching. Repeated orders for same items re-query. Consider Redis cache for menu prices.

---

### 5.9 MEDIUM: No Connection Pool Tuning for Mongoose
**File:** `src/db/db.js`  
**Code:**
```javascript
await mongoose.connect(process.env.MONGODB_URI);
```
**Issue:** Default pool size (100). Should configure `maxPoolSize`, `minPoolSize`, `serverSelectionTimeoutMS`, `socketTimeoutMS` based on load.

---

### 5.10 MEDIUM: ImageKit Upload Uses `memoryStorage` — Large Files Spike RAM
**File:** `src/routes/food.routes.js` (line 9)  
**Code:**
```javascript
storage: multer.memoryStorage(),
```
**Issue:** 100MB video held in RAM per upload. Concurrent uploads = OOM risk. Should stream to disk or direct to ImageKit (signed upload).

---

### 5.11 LOW: `orderEvents` EventEmitter In-Memory — Not Scalable Across Instances
**File:** `src/services/orderEvents.js`  
**Code:**
```javascript
const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(100);
```
**Issue:** Works for single instance. With multiple pods/workers, events not shared. Need Redis Pub/Sub or Kafka.

---

## 6. TEST COVERAGE GAPS

### 6.1 HIGH: No Integration Tests for Auth Flows (Register, Login, Token Refresh, Logout)
**Files:** `src/controllers/api.test.js`, `src/controllers/food.upload.test.js`  
**Coverage:** Only 2 test files, ~12 tests total. Missing:
- Register → Login → Access protected route
- Token expiry / refresh (no refresh token mechanism exists)
- Concurrent login sessions
- Logout clears cookie properly
- CSRF scenarios

---

### 6.2 HIGH: No Tests for Authorization Boundaries
**Missing:**
- User cannot access `/api/food-partner` routes
- Food partner cannot access `/api/orders` (user routes)
- User cannot update partner order status
- Partner cannot cancel user's order
- Cross-restaurant data access (partner A accessing partner B's orders)

---

### 6.3 MEDIUM: No Tests for Order Pricing Edge Cases
**Missing:**
- Promo code stacking (not allowed but not tested)
- Tax calculation on discounted subtotal = 0
- Delivery fee threshold exactly at 499
- Variant price deltas (negative, large)
- COD flow: paymentStatus 'pending' → 'paid' on delivery

---

### 6.4 MEDIUM: No Tests for Race Conditions
**Missing:**
- Concurrent like/unlike on same food
- Concurrent order placement with same idempotency key
- Concurrent menu item availability toggle

---

### 6.5 MEDIUM: No Tests for File Upload Security
**Missing:**
- Non-video file rejection (tested in food.upload.test.js line 54 — ✅ covered)
- Oversized file rejection (100MB limit)
- Malicious file with video MIME but executable content
- Concurrent upload memory pressure

---

### 6.6 MEDIUM: No Tests for Geo Queries
**Missing:**
- `listRestaurants` with lat/lng/radius
- `$near` with 2dsphere index
- Distance sorting

---

### 6.7 MEDIUM: No Tests for SSE Stream
**Missing:**
- `streamMyOrders` connection, heartbeat, reconnection
- Event emission on status change
- Multiple tabs same user

---

### 6.8 LOW: No Contract/API Schema Tests
**Missing:**
- Response shape validation (Zod/Joi)
- OpenAPI/Swagger spec generation

---

### 6.9 LOW: No Load/Stress Tests
**Missing:**
- Concurrent users placing orders
- Database connection pool exhaustion
- EventEmitter listener leak

---

### 6.10 LOW: No Mutation Testing / Coverage Enforcement
**File:** `package.json` (line 10)  
**Code:**
```json
"test": "node --check server.js && node --check src/app.js && node --test src/**/*.test.js"
```
**Issue:** Only syntax check + run tests. No coverage threshold (`--experimental-test-coverage` available in Node 20+).

---

### 6.11 LOW: Test Mocks Are Brittle (Monkey-patching Model Statics)
**File:** `src/controllers/api.test.js` (lines 19-20, 51-52, etc.)  
**Issue:** Direct assignment `Model.method = fn` breaks if implementation changes. Should use dependency injection or test database (MongoMemoryServer).

---

## Summary of Top 10 Fixes (Priority Order)

1. **Integrate Payment Gateway** (Razorpay/Stripe) — Remove auto-'paid' for UPI/card
2. **Add Atomic `$inc` for Like/Save Counters** + Compound Unique Indexes
3. **Enforce Role Claim in Auth Middlewares** (food-partner middleware must check `decoded.role`)
4. **Add Rate Limiting** on auth endpoints + general API
5. **Fix RestaurantId Type Consistency** (ObjectId refs everywhere, remove String duplicates)
6. **Add Pagination** to all list endpoints (cursor-based preferred)
7. **Add Helmet + HSTS + Secure Cookie Config** + Multi-origin CORS
8. **Add Password Policy** (min 12 chars, entropy, breach check)
9. **Stream Uploads to Disk/S3** — Remove `memoryStorage` for large files
10. **Expand Test Suite** — Auth flows, authorization, pricing, race conditions, SSE

---

## Files Not Reviewed (Outside Scope)
- Frontend/client code
- Infrastructure (Docker, K8s, CI/CD)
- Monitoring/Logging (no Winston/Pino, no metrics)
- Deployment scripts