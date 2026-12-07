# Security Specification & Dirty Dozen Payloads — Mahour Firestore Rules

## 1. Data Invariants
1. Every `/users/{userId}` document is private PII and can only be read, created, or updated by `request.auth.uid == userId` with verified email.
2. Every `/farms/{farmId}` document must have `ownerId == request.auth.uid` on creation, immutable `ownerId` and `createdAt`, and server-enforced `request.time` timestamps.
3. Every `/farms/{farmId}/operations/{operationId}` document must reference an existing parent farm via `exists()` and `get()` whose `ownerId == request.auth.uid`, and `farmId` must match the path parameter.
4. No shadow/ghost keys are permitted on any write (`keys().hasOnly(...)` + `affectedKeys().hasOnly(...)`).
5. All IDs are validated against `^[a-zA-Z0-9_\\-]+$` and bounded to `<= 128` characters.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Farm Read**: `get(/farms/farm1)` with `auth = null`.
2. **Unverified Email Write**: `create(/farms/farm1)` with `auth.token.email_verified = false`.
3. **Cross-Tenant Farm List**: `list(/farms)` without `where('ownerId', '==', auth.uid)`.
4. **Cross-Tenant Farm Spoof Create**: `create(/farms/farm1)` where `ownerId != auth.uid`.
5. **Shadow Field Injection on Farm Create**: `create(/farms/farm1)` with extra field `isAdmin: true`.
6. **Client Timestamp Forgery**: `create(/farms/farm1)` with `createdAt` != `request.time`.
7. **Owner Transfer Update Attack**: `update(/farms/farm1)` changing `ownerId` to another UID.
8. **ID Poisoning**: `create(/farms/../../etc/passwd)` or `1500`-char document ID.
9. **Polygon Array Resource Exhaustion**: `create(/farms/farm1)` with 500 vertices (`> 200`).
10. **Orphaned Operation Create**: `create(/farms/nonexistent/operations/op1)`.
11. **Operation Farm-Parent Hijack**: `create(/farms/otherUsersFarm/operations/op1)` setting `ownerId = auth.uid`.
12. **User PII Enumeration**: `list(/users)` by any signed-in user.
