# Foliar Firestore Security Specification

## Data Invariants
1. **Strict Owner Isolation (PII Protection)**: Every profile (`/users/{userId}`), order (`/users/{userId}/orders/{orderId}`), and expense (`/users/{userId}/expenses/{expenseId}`) is readable and writable **only** by the verified authenticated user whose `request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid`.
2. **Parent Existence (Master Gate)**: Creating an order or expense requires the parent `/users/{userId}` profile document to exist.
3. **Immutable Ownership & Timestamps**: `id`, `ownerId`, and `serverCreatedAt` cannot be modified after creation. `serverCreatedAt` and `serverUpdatedAt` must equal `request.time`.
4. **Strict Payload Boundaries**: Every string field enforces `.size()`, every numeric field enforces finite non-negative bounds, and `items` / `payments` arrays are bounded to `<= 30` elements with first-element type validation.
5. **No Shadow Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject unknown fields.
6. **ID Poisoning Guard**: All single-document operations validate path IDs with `^[a-zA-Z0-9_\-]+$` and max length 128.

## The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/u1/orders/ord_1`
2. Authenticated User B reading User A's `/users/uA/orders/ord_1` (cross-tenant PII leak)
3. Authenticated User B listing `/users/uA/orders` without owning `userId`
4. Unverified email user (`email_verified: false`) attempting to write an order
5. Creating an order with `ownerId` spoofed to another UID (`ownerId: "victim"`)
6. Shadow field injection on create: `{ ..., isAdmin: true }`
7. Shadow field injection on update: `{ ..., discountOverride: 999999 }`
8. Client-spoofed `serverCreatedAt` timestamp not equal to `request.time`
9. Updating immutable `ownerId` or `serverCreatedAt` on an existing expense
10. Resource poisoning via oversized document ID (`"a".repeat(200)`) or invalid characters (`"../hack"`)
11. Resource poisoning via `customerName` > 140 chars or `items.size() > 30`
12. Value poisoning via negative expense `amount: -5000` or invalid `fulfillmentStatus: "Hacked"`
