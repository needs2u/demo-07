# Report D — Owner ↔ Customer ↔ Admin communication in B2B

Eleven workflows that cross roles, each traced from the tap to the database and on to the other party's screen.

**How updates travel in B2B today.** There is no live channel. Socket.IO is used elsewhere in the project but no B2B event is emitted or listened for. Every B2B screen gets new data in one of three ways:

1. **Reload on focus** — the screen refetches whenever it comes to the front (most B2B screens use `useFocusEffect`).
2. **Pull to refresh.**
3. **A push notification** — only for quote events (request sent, quote sent, confirmed, declined). Tapping it opens the request list.

So "the other party sees it" always means "at their next load, or when they act on a push". Nothing updates while a screen is simply left open.

**Verification words.** *Server verified (local)*: the API steps were run on the local test server (probe ids from Report I). *Not live*: the flow needs routes missing on production (H1). No flow was run end to end on two devices.

---

## W1 — An owner lists a business; admin approves; buyers find it

```
Owner (app)                         Backend                          Admin (panel)                 Buyer (app)
  │ fill the form, Submit              │                                 │                            │
  │── upload photos/brochure ─────────▶ Supabase storage (public URLs)   │                            │
  │── POST /b2b ──────────────────────▶│ create B2BBusiness              │                            │
  │                                    │ isVerified=false (forced)       │                            │
  │── POST /b2b/:id/items (each) ─────▶│ create B2BItem                  │                            │
  │◀─ "submitted… live once verified" ─│                                 │                            │
  │                                    │      (nobody is notified)       │                            │
  │                                    │◀── GET /b2b?includeUnverified ──│ opens Businesses tab       │
  │                                    │◀── PUT /b2b/:id {isVerified} ───│ Verify → Confirm           │
  │◀──────── email "verified" ─────────│ first approval only             │                            │
  │                                    │◀──────────── GET /b2b, /b2b/categories, /b2b/:id ────────────│
  │                                    │──────────── the listing is now included ────────────────────▶│
```

| Step | API | Database | Evidence |
|---|---|---|---|
| Create | `POST /b2b` | `B2BBusiness` row; `userId` = the caller; approval, sponsorship and rating forced to off/0 for non-admins | `b2b.ts:298-362`; probe P00 |
| Items | `POST /b2b/:id/items`, one call each | `B2BItem` rows | `B2BItemDrafts.tsx:36-60` |
| Approve | `PUT /b2b/:id { isVerified: true }` | `B2BBusiness.isVerified` | `b2b.ts:399-437` |
| Discover | `GET /b2b` filters `isVerified: true` | — | `b2b.ts:156-158`; probe P01 |

| State | Seen by |
|---|---|
| Pending (`isVerified=false`) | Owner: "PENDING REVIEW" in My listings and on their own profile. Buyers: "Business not found". Admin: "Pending" badge |
| Approved | Everyone |

**Notification and refresh.** The owner gets one email on first approval. There is no in-app notification or push for approval, and none at all for un-approval or deletion. **Admin is never told a listing is waiting**; they must open the tab.

**Failure cases.** A failed photo upload stops the submit. Items that fail to save are named in the success message and can be re-added. There is no "rejected" state or reason: admin can only leave a listing pending or delete it. Admin's own create and approve actions show nothing on failure (M6).

**Verification:** server verified (local) for create, approval gating and visibility. Email sending not verified. Item creation not live.

---

## W2 — An owner edits their listing; buyers see the change

```
Owner ── PUT /b2b/:id ──▶ Backend ── update B2BBusiness ──▶ (stays approved)
Buyer ── GET /b2b/:id (next time the profile gains focus) ──▶ sees the new details
```

- Owner can change name, category, address, contacts, description, photos, brochure, logo, cover, type, sub-category, hours, tags, highlights (`b2b.ts:388-402`).
- `isVerified`, `isSponsored`, `rating`, `reviews` sent by an owner are discarded (`:406-411`; probe P25).
- **No re-review.** An approved listing can be renamed and repurposed and stays approved (M3). Admin is not notified.
- Buyers get the new data on their next load; a profile already open does not change until it is left and reopened.

**Verification:** server verified (local).

---

## W3 — An owner adds, edits, hides or deletes a product or service

```
Owner ── POST /b2b/:id/items | PUT /b2b/items/:id | DELETE ──▶ B2BItem
Buyer ── GET /b2b/items  or  GET /b2b/:id ──▶ only active items of approved businesses
Admin ── GET /b2b/admin/items ──▶ everything, with the same edit/hide/delete controls
```

- The "Visible" switch sets `active`. Hidden items stay in the owner's and admin's lists and vanish from buyers' lists (`b2bMarketplace.ts:183,573`).
- An item added by an admin to someone's listing appears in that owner's Manage products with no notice.
- A request already sent for an item is not affected by hiding or deleting the item: the request keeps the item's name as text (`B2BQuote.itemName`).

**Verification:** server verified (local) including ownership (P14). Not live.

---

## W4 — Quote request → owner's quote → buyer confirms or declines

This is the main buyer–owner conversation.

```
Buyer (app)                              Backend                                   Owner (app)
  │ Request Quote form, Send                │                                          │
  │── upload attachment (optional) ────────▶ Supabase storage (public URL)             │
  │── POST /b2b/:id/quote ─────────────────▶│ create B2BQuote  status = Pending        │
  │                                         │ Notification row + push ────────────────▶│ "New quote request for <business>"
  │◀─ "Request sent" ───────────────────────│                                          │ tap → Requests list (owner)
  │                                         │◀──────────── GET /b2b/my-quotes ─────────│ opens the request
  │                                         │◀── PUT /b2b/quotes/:id/reply ────────────│ price and/or note, Send Quote
  │                                         │ quotedPrice, ownerReply, repliedAt       │
  │                                         │ status = Quote Received                  │
  │◀──── Notification row + push ───────────│ "Quote received from <business>"         │
  │ tap → Requests list (buyer)             │                                          │
  │── GET /b2b/my-enquiries ───────────────▶│                                          │
  │── PUT /b2b/quotes/:id/status ──────────▶│ status = Confirmed  (or Rejected)        │
  │                                         │ Notification row + push ────────────────▶│ "Quote confirmed" / "Quote declined"
  │ sees it under "My Orders"               │                                          │ sees it under "Orders"
```

| Step | API | Database | Evidence |
|---|---|---|---|
| Send | `POST /b2b/:id/quote` | `B2BQuote` created, `status='Pending'` | `b2b.ts:476-531`; P07 |
| Quote | `PUT /b2b/quotes/:id/reply` | `quotedPrice`, `ownerReply`, `repliedAt`, `status='Quote Received'` | `b2bMarketplace.ts:463-500` |
| Revise | Same route again | Price and note overwritten; no history kept | Same |
| Confirm | `PUT /b2b/quotes/:id/status { Confirmed }` | `status='Confirmed'` | `:504-553`; P17, P20 |
| Decline | `PUT … { Rejected }` by either side | `status='Rejected'` | P18 |

Status transitions: see Report F.

**Notification and refresh.** Each step writes a `Notification` row for the other party and sends a push carrying `{ type:'b2b_quote', audience, quoteId }` (`lib/b2b.ts:139-149`). Tapping the push opens the request **list** for that side, not the request (`AppNavigator.tsx:689-692`). In-app, the notification row cannot be opened at all: the table stores no target and tapping only marks it read (M5).

**Failure cases and gaps**

| Case | What happens | Finding |
|---|---|---|
| The listing has no owner account | The request is saved, nobody is notified, and only an admin could answer — but admin has no reply control | M8 |
| The listing's owner account is a shared staff account | The request reaches that account, not the business. True for 140 of 141 live listings | H5 |
| The listing is not approved | The request is still accepted | M1 |
| The buyer changes their mind before a quote | No button; the API would allow a decline | M12 |
| The owner prices a declined request | It reopens to "Quote Received" and can then be confirmed | M2 |
| Either side has the request open while the other acts | The open page does not change; it is a snapshot | M5 |
| The owner deletes the listing | Every request, confirmed ones included, is deleted for both sides | H4 |
| The same buyer sends many requests | All accepted, each with a push to the owner | H6 |
| After "Confirmed" | Nothing further exists: no order, payment, delivery or invoice | M4 |
| Lost connection while sending | The form shows the error and keeps its contents; nothing is retried automatically |  |

**Verification:** server verified (local) for every step and rule (P02, P07, P12, P13, P16–P24). Push delivery not verified. The reply and status steps are not live.

---

## W5 — Chat between a buyer and an owner

```
Buyer (profile → Chat)                   Backend                              Owner (Dashboard → Chats)
  │── GET /b2b/:id/chat ─────────────────▶│ Messages for (business, me)         │
  │── POST /b2b/:id/chat { text } ───────▶│ create Message isUser=true          │
  │                                       │ (no notification, no push)          │ ✗ not told
  │                                       │◀──── GET /b2b/my-chats ─────────────│ only if they open Chats
  │                                       │◀──── GET /b2b/:id/chat/:customerId ─│ opens the thread
  │                                       │◀──── POST /b2b/:id/chat/:customerId │ reply
  │                                       │ create Message isUser=false         │
  │◀── Notification row (no push) ────────│ "New reply from <business>"         │
  │ sees the reply only after closing and reopening the chat                    │
```

| Step | Evidence |
|---|---|
| Buyer's message creates only a `Message` | `b2b.ts:580-603`; probe P06 (0 notifications for the owner) |
| Owner's thread list: latest line per (business, customer) | `b2b.ts:263-295` |
| Owner's reply creates a `Notification` row, no push | `b2b.ts:661-683` |
| Neither chat screen refreshes after opening | `B2BProfileScreen.tsx:91-96`; `B2BChatRoomScreen.tsx:39-41` |

**Gaps.** The owner is not told about a new message (H2). There is no unread count or read marker. An owner can write to a user who never contacted them (H3; probe P08). A message can be sent to a listing that is not approved, and to an id that does not exist (server error) (M1; P03, P10). Messages are deleted with the listing (H4). Chat is text only.

**Verification:** server verified (local). Available on production (these routes exist on the older server).

---

## W6 — A buyer reviews a business

```
Buyer ── POST /b2b/:id/reviews { rating, comment } ──▶ upsert B2BReview ──▶ recalculate B2BBusiness.rating, reviews
Owner ── GET /b2b/received-reviews ──▶ sees it (on next load)          Admin ── GET /b2b/admin/reviews ──▶ can delete
Every buyer ── cards and profile show the new rating at their next load
```

- Allowed only for someone who has sent this business a request or a chat message, and never the owner (`b2bMarketplace.ts:648-662`; probes P26, P27).
- One review per buyer per business; posting again edits it.
- The owner is **not notified** of a new review and cannot reply to it.
- Deleting (by the reviewer or an admin) recalculates the rating.

**Verification:** server verified (local) P26–P28. Not live.

---

## W7 — A buyer saves a business

`POST /b2b/:id/save` creates or removes a `B2BSavedBusiness` row. It is private to the buyer: the owner sees no "saved by" count and gets no notice. The heart flips immediately and flips back with an alert if the call fails (`useSaveToggle.ts`). **Verification:** server verified (local). Not live.

---

## W8 — Admin changes categories or sub-categories

```
Admin (Catalog)        ── PUT /categories/b2b/subcategories/:id ──▶ Subcategory  ──┐ rename is cascaded to
Admin (B2B → Sub-cats) ── POST/PUT/DELETE /b2b/subcategories ─────▶ B2BSubCategory ┘ B2BBusiness + B2BItem
Apps ── GET /b2b/categories (on focus) ──▶ new names, new entries, switched-off ones gone
```

| Admin action | Effect in the apps | Evidence |
|---|---|---|
| Add a category or sub-category | Appears at the next load of Home, Categories, the business form | `b2bMarketplace.ts:49-109` |
| Rename | Listings and items filed under the old name move to the new one in one transaction | `lib/b2b.ts:125-136` |
| Switch off | Disappears, with its sub-categories; listings keep their text and are not re-listed as owner-typed | `b2bMarketplace.ts:54-65` |
| Delete a sub-category | Listings keep the name as text; it may then show as an owner-typed category |  |
| Owner types a new category ("Other") | Becomes a live category for everyone as soon as that listing is approved; admin is not asked | `:76-102` |

Admin's Catalog page and its Sub-categories tab are two separate places for the two levels. **Verification:** server verified (local). Not live for buyers (the app falls back to the Catalog list).

---

## W9 — Admin approves, un-approves, sponsors, edits or deletes a listing

| Admin action | Database | Owner sees | Buyers see |
|---|---|---|---|
| Verify | `isVerified=true` | Email (first time). "VERIFIED" at next load | Listing appears at next load |
| Unverify | `isVerified=false` | "PENDING REVIEW" at next load. No notice | Listing disappears from lists; an open profile stays until left; a saved copy is still returned by the saved list (L1) |
| Sponsored | `isSponsored=true` | Nothing | First under "Relevance" sorting |
| Edit any field | Whitelisted fields | The new values at next load. No notice | Same |
| Delete | Listing and everything attached | Gone. No notice | Gone, including their own requests to it (H4) |

**Verification:** server verified (local). Email not verified.

---

## W10 — Profile views and the owner's counters

`POST /b2b/:id/view` adds 1 to `B2BBusiness.views` each time a signed-in user other than the owner opens the profile (`b2b.ts:450-473`). The owner's dashboard shows the sum as "Leads" and My listings shows it as "views" (M11). It counts page opens, not people: reopening the profile counts again. **Verification:** code only.

---

## W11 — Account deletion with B2B data

- A user who owns a listing cannot delete their account: the purge refuses and names "N B2B business(es)" (`backend/src/utils/accountPurge.ts:31-37`).
- Deleting the listing first removes all buyers' requests, chats and reviews for it (H4).
- A buyer deleting their account removes their own requests, reviews and saved listings by cascade; the owner's request list silently shrinks.

**Verification:** code only.

---

## Summary of mechanisms

| Change | Reaches the other party by | Timing |
|---|---|---|
| New listing waiting for approval | Nothing | Admin must look |
| Listing approved | Email to the owner | Once |
| Listing un-approved, edited by admin, or deleted | Nothing | At next load |
| Owner edits listing or items | Nothing | Buyers' next load |
| Quote request sent | In-app notification + push to the owner | Immediate, if the owner has a push token |
| Quote sent or revised | In-app notification + push to the buyer | Immediate |
| Quote confirmed or declined | In-app notification + push to the other side | Immediate |
| Buyer's chat message | **Nothing** | When the owner opens Chats |
| Owner's chat reply | In-app notification, no push | When the buyer reopens the chat |
| New review | Nothing | Owner's next load |
| Category changes by admin | Nothing | Apps' next load |
