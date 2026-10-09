# Report F — B2B data model and status flow

Source: `backend/prisma/schema.prisma` (models `B2BBusiness`, `B2BItem`, `B2BReview`, `B2BSavedBusiness`, `B2BSubCategory`, `B2BQuote`, `Message`, `Notification`) and the routes in Report E.

## Entities and relationships

```
User ──1:N── B2BBusiness ──1:N── B2BItem
  │               │──1:N── B2BQuote ──N:1── User (customer)
  │               │──1:N── Message  ──N:1── User (the buyer in the thread)
  │               │──1:N── B2BReview ─N:1── User (reviewer)
  │               └──1:N── B2BSavedBusiness ─N:1── User
  └──1:N── Notification

Category 'b2b' ──1:N── Subcategory (= a B2B category) ──1:N── B2BSubCategory
```

| Model | What it is | Key fields | Deleting the parent |
|---|---|---|---|
| `B2BBusiness` | A listing | `userId` (owner, optional), `name`, `category`, `subCategory`, `location`, `lat`, `lng`, contact fields, `images[]`, `brochure`, `logo`, `coverImage`, `businessType`, hours, `tags[]`, `highlights[]`, `isVerified`, `isSponsored`, `rating`, `reviews`, `views`, `seedRating`, `seedReviews` | The `User` relation has no cascade: an account that owns a listing cannot be deleted (M14) |
| `B2BItem` | A product or service of a listing | `type`, `name`, `category`, `price`, `unit`, `moq`, `moqUnit`, `images[]`, `tag`, `active` | Deleted with the listing |
| `B2BQuote` | A buyer's request and the owner's answer | `customerId`, `message`, `requestType`, `itemId`, `itemName`, `quantity`, `unit`, `deliveryDate`, `budgetRange`, `attachment`, `quotedPrice`, `ownerReply`, `repliedAt`, `status` | Deleted with the listing, and with the buyer's account |
| `Message` | One chat line. Shared with support and worker chat; a B2B line has `b2bBusinessId` set | `text`, `isUser` (true = from the buyer), `userId` (always the buyer), `b2bBusinessId` | Deleted with the listing |
| `B2BReview` | One buyer's review of a listing | `rating` 1–5, `comment`; unique on (business, user) | Deleted with the listing or the reviewer |
| `B2BSavedBusiness` | A buyer's saved listing | unique on (user, business) | Deleted with either |
| `B2BSubCategory` | Second level under a B2B category | `categoryId` (a `Subcategory.id`), `name`, `icon`, `sortOrder`, `active` | Not linked by a foreign key |
| `Notification` | In-app notification | `userId`, `title`, `message`, `type` (always `system` for B2B), `isRead`. **No field for what it points to** (M5) | — |

**How a listing is tied to a category.** By name, not id. `B2BBusiness.category` and `subCategory` are free text; a listing counts as "in Healthcare" if either field equals the category's name or any of its sub-category names (`lib/b2b.ts:104-123`). A name not in admin's tree becomes an "owner-typed" category (`b2bMarketplace.ts:76-102`).

**Indexes.** Only `B2BItem(b2bBusinessId)` and `B2BSubCategory(categoryId)`, plus the two unique pairs. None on `B2BQuote`, on B2B `Message` lookups, or on `B2BBusiness.userId`/`isVerified` (L3).

## Who can change what

| Field or record | Buyer | Owner | Admin | Notes |
|---|---|---|---|---|
| Listing: name, category, location, contact, description, photos, brochure, logo, cover, type, sub-category, hours, tags, highlights | — | Yes, own listing | Yes | `b2b.ts:388-402`. No re-review after approval (M3) |
| Listing: `isVerified` (approved) | — | No | Yes | Stripped for non-admins (`b2b.ts:406-411`); confirmed P00, P25 |
| Listing: `isSponsored` | — | No | Yes | Same |
| Listing: `rating`, `reviews` | — | No | At creation only | Otherwise calculated from reviews (`lib/b2b.ts:157-177`) |
| Listing: `views` | Adds 1 by opening the profile | Own views not counted | — | `b2b.ts:450-473` |
| Listing: `userId` (owner) | — | — | At creation only, by API; no field in the admin form | M8 |
| Listing: delete | — | Yes, own | Yes | Cascades (H4) |
| Item: all fields, visible switch, delete | — | Yes, own listing's | Yes | `b2bMarketplace.ts:243-281,595-619` |
| Request: create | Yes | (Also allowed to own listing, L2) | — | `b2b.ts:476` |
| Request: `quotedPrice`, `ownerReply` | — | Yes | Yes (API only) | `b2bMarketplace.ts:463` |
| Request: `status` → `Confirmed` | Yes, after a quote | No | No | `:526-535` |
| Request: `status` → `Rejected` | Yes | Yes | Yes (API only) | `:504-553` |
| Review: create, edit own, delete own | Yes, after contacting the business | Not on own listing | Delete only | `:634-675,325-343` |
| Saved listing | Yes | Yes | — | `:678-700` |
| B2B category (name, picture, on/off) | — | — | Yes, in Catalog | `Subcategory` under `b2b` |
| B2B sub-category | — | — | Yes, B2B page | `:112-172` |

## Status values and transitions

### Listing

There is no status field; the state is `isVerified`.

| State | Meaning | Who sees it | How it changes |
|---|---|---|---|
| `isVerified = false` | Waiting for approval | Owner (My listings, own profile), admin | Created by an owner; or an admin un-approves |
| `isVerified = true` | Live | Everyone | Admin approves (`PUT /b2b/:id` with `isVerified: true`). The owner gets an email the first time |

There is no "rejected" state and no reason field: an admin can only leave a listing pending or delete it.

### Quote request

`B2BQuote.status` is free text. Values written by the code: `Pending`, `Quote Received`, `Confirmed`, `Rejected`. `Replied` is the older server's name for `Quote Received` and is still read.

| From | To | Who | Rule in code | Notification |
|---|---|---|---|---|
| (new) | `Pending` | Buyer | `b2b.ts:496-511` | Owner: row + push |
| `Pending` | `Quote Received` | Owner | `b2bMarketplace.ts:484-488` | Buyer: row + push |
| `Quote Received` | `Quote Received` (revised) | Owner | Same route; price and note overwritten | Buyer: row + push each time |
| `Quote Received` | `Confirmed` | Buyer | `:526-536` | Owner: row + push |
| `Quote Received` | `Rejected` | Buyer or owner | `:536` | The other party |
| `Pending` | `Rejected` | Buyer or owner | `:536` | The other party. The buyer has no button for this (M12) |
| `Rejected` | `Quote Received` | Owner | Allowed: only `Confirmed` is blocked (`:474`) — **M2**, confirmed by probe P19 | Buyer |
| `Confirmed` | anything | Nobody | `:474`, `:522` | — |

```
            buyer sends                owner prices               buyer confirms
 (none) ───────────────▶ Pending ───────────────▶ Quote Received ───────────────▶ Confirmed (final)
                            │                        │      ▲
                            │ buyer or owner         │      │ owner prices again (M2)
                            ▼ declines               ▼      │
                         Rejected ◀──────────────────┘──────┘
```

What the screens call these:

| Status | Buyer's My B2B | Owner's dashboard |
|---|---|---|
| `Pending` | "My Enquiries" | "New Quotes" / "Awaiting Your Quote" |
| `Quote Received` | "My Quotes" | counted in "Enquiries" |
| `Confirmed` | "My Orders" | "Orders" / "Manage Orders" |
| `Rejected` | "Declined" filter in the request list; no counter | "Declined" filter in the request list; no counter |

`Confirmed` is the end of the flow: nothing else is created (M4).

### Review and rating

- One review per buyer per listing; posting again replaces it.
- After every write or delete, `B2BBusiness.rating` and `reviews` are recalculated from the review rows.
- A rating and count the listing already carried (typed by an admin) are captured once in `seedRating`/`seedReviews` and real reviews are added on top. A rating with zero reviews behind it has no weight and is dropped at the first real review (`lib/b2b.ts:166-170`).

### Chat

No status. A thread is every `Message` with the same `b2bBusinessId` and `userId`; `isUser` says which side wrote the line. There is no read marker and no unread count.

## Data-quality observations on live data (read-only)

| Observation | Figure |
|---|---|
| Approved listings | 141 |
| Distinct owner accounts | 3 (118, 22 and 1 listings) — H5 |
| Distinct `category` values | 58 (M13) |
| Listings with coordinates | 123 of 141 (the other 18 are placed last in "sort by distance") |
| Listings with a phone number | 78 of 141 |
| Listings with an email | 17 of 141 |
| Listings with a description | 50 of 141 |
| Listings with at least one photo | 140 of 141 |
