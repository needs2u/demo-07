# Report E — B2B API ↔ database matrix

All paths are under `/api`. Both routers are mounted at `/api/b2b` (`backend/src/server.ts:116,118`): `routes/b2b.ts` first, then `routes/b2bMarketplace.ts`. Fixed paths are declared before `/:id` in both files, so a fixed path is never read as a business id.

**Auth column**

- **Public** — no token needed. Some public routes read the token if one is sent (`optionalUser`, `lib/b2b.ts:12-22`) to add "is this saved / is this mine".
- **User** — `authenticateToken` (`middleware/auth.ts:21-37`): any signed-in account.
- **Owner** — signed in, and `B2BBusiness.userId` equals the caller, or an admin with the B2B or Companies page (`canManageBusiness`, `b2bMarketplace.ts:35-38`; the same test inline in `b2b.ts`).
- **Admin** — `requirePermission(page.b2b | page.n2u | page.companies)` (`b2bMarketplace.ts:20`).

"Live" says whether the route answered on production on the audit date (read-only check; see Report I). Routes not probed live are marked "—".

## Listings — `backend/src/routes/b2b.ts`

| # | Method & path | Auth | Request | Database | Side effects | Response | Called from | Live |
|---|---|---|---|---|---|---|---|---|
| 1 | `GET /b2b` (`:96`) | Public | Query: `category`, `subCategory`, `businessType` (comma list), `minRating`, `q`, `location`, `sort` (`rating` \| `distance` \| `relevance`), `lat`, `lng`, `openNow`, `includeUnverified` (honoured only for an admin token) | Reads `B2BBusiness` (all matching rows, newest first, no paging), the category tree (`Subcategory` where `categoryId='b2b'`, `B2BSubCategory`), `B2BSavedBusiness` for the caller | None | Array of full listing rows plus `businessType` (worked out if blank), `mainCategory`, `isOpenNow`, `isSaved`, `distanceKm` | App: `b2bApi.businesses` (Business list, Category, Search), `EditB2BBusinessScreen.tsx:77`. Admin: `api.getB2BBusinesses` | 200 |
| 2 | `GET /b2b/my-businesses` (`:217`) | User | — | Reads `B2BBusiness` where `userId` = caller | None | Array of rows | App: My listings, Item form, older-server fallbacks | — |
| 3 | `GET /b2b/my-quotes` (`:231`) | User | — | Reads `B2BQuote` where the business belongs to the caller; joins `customer` (name, phone, email) and `business` (name, location) | None | Array | App: `b2bApi.incomingQuotes` (owner's Enquiries) | — |
| 4 | `GET /b2b/my-chats` (`:263`) | User | — | Reads `Message`: the latest per (business, customer) for the caller's businesses | None | Thread list: business, customer, last message, time | App: `MyB2BChatsScreen.tsx:24` | — |
| 5 | `GET /b2b/dashboard-stats` (`:36`) | User | — | Reads `B2BBusiness`, `User`, `B2BQuote` | None | `totalViews`, `newLeads`, `ownerName`, `recentLeads` | **No caller** (finding L8) | — |
| 6 | `POST /b2b` (`:298`) | User | `name`, `category`, `location` required; `locationLink`, `lat`, `lng`, `email`, `phone`, `altPhone`, `description`, `images[]`, `brochure`, profile fields (`logo`, `coverImage`, `businessType`, `subCategory`, `whatsapp`, `openingTime`, `closingTime`, `workingDays[]`, `tags[]`, `highlights[]`). `rating`, `reviews`, `isSponsored`, `isVerified`, `userId` are honoured for admins only | Creates `B2BBusiness`. `userId` = caller, or for an admin the `userId` in the body or null | None | 201 + the row | App: `EditB2BBusinessScreen.tsx:284`. Admin: `api.createB2BBusiness` | — |
| 7 | `PUT /b2b/:id` (`:365`) | Owner | Any of: `name`, `category`, `location`, `locationLink`, `lat`, `lng`, `email`, `phone`, `altPhone`, `description`, `images`, `brochure`, profile fields. `isSponsored`, `isVerified` (or `verified`) for admins only. `rating`, `reviews`, `userId`, `views` are never editable here | Updates `B2BBusiness` | On first approval (`isVerified` false → true): email to the listing's email or the owner's (`sendB2BVerificationEmail`) | The row | App: `EditB2BBusinessScreen.tsx:265`. Admin: `api.updateB2BBusiness`, `api.verifyB2BBusiness` | — |
| 8 | `DELETE /b2b/:id` (`:534`) | Owner | — | Deletes `B2BBusiness`; cascades to `B2BQuote`, `Message`, `B2BItem`, `B2BReview`, `B2BSavedBusiness` (finding H4) | None | `{ success: true }` | App: `MyB2BBusinessesScreen.tsx:82`. Admin: `api.deleteB2BBusiness` | — |
| 9 | `POST /b2b/:id/view` (`:450`) | User | — | Increments `B2BBusiness.views`; not for the owner's own views | None | `{ views }` | App: `b2bApi.recordView` (business profile) | — |
| 10 | `POST /b2b/:id/quote` (`:476`) | User | `message` or `itemName` required; `requestType`, `itemId`, `quantity`, `unit`, `deliveryDate`, `budgetRange`, `attachment` | Creates `B2BQuote` with `status='Pending'`. Does not check the listing is approved (M1) | `notifyUser(owner)`: `Notification` row + push with `{ type:'b2b_quote', audience:'owner', quoteId }` | 201 + the row | App: `b2bApi.requestQuote` | — |
| 11 | `GET /b2b/:id/chat` (`:562`) | User | — | Reads `Message` for (business, caller) | None | Array, oldest first | App: `B2BProfileScreen.tsx:93` | — |
| 12 | `POST /b2b/:id/chat` (`:580`) | User | `text` required | Creates `Message` (`isUser: true`). Does not look the business up (M1) | **None — the owner is not notified** (H2) | 201 + the row | App: `B2BProfileScreen.tsx:172` | — |
| 13 | `GET /b2b/:id/chat/:customerId` (`:608`) | Owner | — | Reads `Message` for (business, customer) | None | Array | App: `B2BChatRoomScreen.tsx:27` | — |
| 14 | `POST /b2b/:id/chat/:customerId` (`:636`) | Owner | `text` required | Creates `Message` (`isUser: false`). Does not check a thread exists (H3) | `Notification` row for the customer; **no push** | 201 + the row | App: `B2BChatRoomScreen.tsx:47` | — |

## Marketplace — `backend/src/routes/b2bMarketplace.ts`

| # | Method & path | Auth | Request | Database | Side effects | Response | Called from | Live |
|---|---|---|---|---|---|---|---|---|
| 15 | `GET /b2b/categories` (`:49`) | Public | — | Reads the category tree, approved `B2BBusiness` (category, subCategory), switched-off `Subcategory` and `B2BSubCategory` | None | Admin's categories with sub-categories and business counts, then owner-typed categories (`custom: true`) | App: `b2bApi.categories` (Home, Categories, Category, Items, Search, business form, profile fields, View All) | **404** |
| 16 | `GET /b2b/subcategories` (`:112`) | Admin | — | Reads `B2BSubCategory` (inactive included) | None | Array | Admin: Sub-categories tab, business form | **404** |
| 17 | `POST /b2b/subcategories` (`:120`) | Admin | `categoryId` (must be a `Subcategory` under `b2b`), `name`; `icon`, `sortOrder`, `active` | Creates `B2BSubCategory` | None | 201 + row | Admin | — |
| 18 | `PUT /b2b/subcategories/:subId` (`:142`) | Admin | `name`, `icon`, `sortOrder`, `active` | Updates `B2BSubCategory`; on rename, moves `B2BBusiness.category`/`subCategory` and `B2BItem.category` to the new name in one transaction (`lib/b2b.ts:125-136`) | None | Row | Admin | — |
| 19 | `DELETE /b2b/subcategories/:subId` (`:165`) | Admin | — | Deletes `B2BSubCategory` (listings keep the name as text) | None | `{ success }` | Admin | — |
| 20 | `GET /b2b/items` (`:180`) | Public | Query: `q`, `type`, `category`, `businessId`, `minPrice`, `maxPrice`, `sort` (`price_asc` \| `price_desc`) | Reads `B2BItem` where `active` and the business is approved; at most 200 | None | Items with a small business card | App: `b2bApi.items` (Items, Category, Search) | **404** |
| 21 | `GET /b2b/my-items` (`:216`) | User | Query: `businessId` | Reads `B2BItem` of the caller's businesses, inactive included | None | Array | App: Manage products | — |
| 22 | `POST /b2b/:id/items` (`:595`) | Owner | `name` required; `type` (`product` \| `service`), `description`, `category`, `price`, `unit`, `moq`, `moqUnit`, `images[]`, `tag`, `active` | Creates `B2BItem`; category defaults to the business's | None | 201 + row | App: Item form, drafts on the business form. Admin: Products & Services tab | — |
| 23 | `PUT /b2b/items/:itemId` (`:243`) | Owner | Any item field | Updates `B2BItem` | None | Row | App: Item form, the visible switch. Admin | — |
| 24 | `DELETE /b2b/items/:itemId` (`:265`) | Owner | — | Deletes `B2BItem` | None | `{ success }` | App, Admin | — |
| 25 | `GET /b2b/saved` (`:287`) | User | — | Reads `B2BSavedBusiness` + business | None | Listings with `isSaved`, `isOpenNow`, `savedAt` | App: Saved | — |
| 26 | `POST /b2b/:id/save` (`:678`) | User | `{ saved: boolean }`, or empty to flip | Creates or deletes `B2BSavedBusiness` (unique on user + business) | None | `{ saved }` | App: heart on cards and profile | — |
| 27 | `GET /b2b/my-reviews` (`:300`) | User | — | Reads `B2BReview` by the caller | None | Array with business card | App: My reviews | — |
| 28 | `GET /b2b/received-reviews` (`:313`) | User | — | Reads `B2BReview` on the caller's businesses | None | Array with reviewer name | App: owner's reviews | — |
| 29 | `GET /b2b/:id/reviews` (`:621`) | Public | — | Reads `B2BReview` for the business (no approval check, L1) | None | Array | No direct caller found; the profile uses `reviewList` from `GET /:id` | — |
| 30 | `POST /b2b/:id/reviews` (`:634`) | User | `rating` 1–5; `comment` | Upserts `B2BReview` (one per user per business). Refused for the owner and for anyone with no request or chat message to this business | `refreshBusinessRating`: recalculates `B2BBusiness.rating`, `reviews`, and captures `seedRating`/`seedReviews` once | 201 + row | App: review box on the profile | — |
| 31 | `DELETE /b2b/reviews/:reviewId` (`:325`) | The reviewer, or Admin | — | Deletes `B2BReview` | `refreshBusinessRating` | `{ success }` | App: My reviews. Admin: Reviews tab | — |
| 32 | `GET /b2b/my-enquiries` (`:356`) | User | Query: `status` | Reads the caller's `B2BQuote` + business + customer | None | Array | App: buyer's Enquiries | — |
| 33 | `GET /b2b/my-summary` (`:367`) | User | — | Counts `B2BQuote` by status, `B2BSavedBusiness`, `B2BReview`; latest 5 requests | None | `enquiries`, `quotes`, `orders`, `saved`, `reviews`, `recentEnquiries` | App: My B2B | **404** |
| 34 | `GET /b2b/owner-summary` (`:392`) | User | Query: `days` (1–365, default 30) | Reads the caller's `B2BBusiness`; counts `B2BQuote` by status in the period, `B2BItem`; latest 5 requests | None | `enquiries`, `newQuotes`, `orders`, `products`, `rating`, `leads` (= views), `recentEnquiries` | App: Business dashboard | — |
| 35 | `PUT /b2b/quotes/:quoteId/reply` (`:463`) | Owner | `quotedPrice` and/or `ownerReply` | Updates `B2BQuote`: `quotedPrice`, `ownerReply`, `repliedAt`, `status='Quote Received'`. Refused only when `Confirmed` (M2) | `notifyUser(buyer)`: row + push `{ audience:'buyer' }` | Row with business and customer | App: request detail (owner) | — |
| 36 | `PUT /b2b/quotes/:quoteId/status` (`:504`) | The buyer or Owner | `{ status: 'Confirmed' \| 'Rejected' }` | Updates `B2BQuote.status`. Confirm: buyer only, and only from `Quote Received`/`Replied`. Nothing after `Confirmed` | `notifyUser` to the other party | Row | App: request detail | — |
| 37 | `GET /b2b/admin/quotes` (`:432`) | Admin | — | Reads latest 500 `B2BQuote` | None | Array | Admin: Quote Requests tab | — |
| 38 | `GET /b2b/admin/items` (`:441`) | Admin | — | Reads latest 1000 `B2BItem` | None | Array | Admin: Products & Services tab | — |
| 39 | `GET /b2b/admin/reviews` (`:450`) | Admin | — | Reads latest 500 `B2BReview` | None | Array | Admin: Reviews tab | — |
| 40 | `GET /b2b/:id` (`:562`) | Public | — | Reads `B2BBusiness`, its `B2BItem` (inactive too for the owner), latest 50 `B2BReview`, the caller's `B2BSavedBusiness`, the category tree. 404 if not approved unless owner or admin | None | The listing + `items`, `reviewList`, `myReview`, `isSaved`, `isOwner`, `isOpenNow`, `mainCategory`, `businessType` | App: `b2bApi.business` (Profile, Request quote) | — |

## Related routes outside the B2B routers

| # | Method & path | Why it matters to B2B |
|---|---|---|
| 41 | `GET /categories/b2b/subcategories` (`routes/categories.ts`) | Admin's list of B2B categories (they are `Subcategory` rows under the `b2b` category); also the app's fallback when `/b2b/categories` is missing (`b2bApi.ts:231-234`). |
| 42 | `PUT /categories/:categoryId/subcategories/:subId` (`categories.ts:79-87`) | Renaming or switching off a B2B category in admin's Catalog; a rename is cascaded to listings and items. |

## Mismatches found while mapping

| Kind | Detail |
|---|---|
| Sent by a client, ignored by the server | Admin's edit sends the whole row back, including `rating`, `reviews`, `views`, `userId`, `mainCategory`, `isOpenNow`, `isSaved`, `distanceKm`; all are dropped by the whitelist (`b2b.ts:388-394`). Harmless, but the admin form's rating cannot be edited after creation. |
| Stored but never shown or used | `B2BQuote.itemId` (stored, never read back to link to the item). `B2BBusiness.locationLink` is not offered on the app's form, though the profile uses it for directions when present. |
| In the response, not needed by the caller | `GET /b2b` returns `userId`, `email`, `altPhone`, `seedRating`, `seedReviews` to anonymous callers (M9). |
| Same thing, two names | Request status `Replied` (older server) and `Quote Received` (current); both are handled (`b2bMarketplace.ts:379,531`; `B2BEnquiryDetailScreen.tsx:39`). Admin's update accepts both `isVerified` and `verified` (`b2b.ts:399-401`). |
| Missing paging | `GET /b2b`, `/b2b/my-quotes`, `/b2b/my-enquiries`, `/b2b/my-chats`, `/b2b/saved` return everything; `items` and the admin lists stop at fixed caps (200, 500, 1000) with no way to ask for the next page. |
| Multi-step without a transaction | Creating a listing then its draft items is one call per item from the app (`B2BItemDrafts.tsx:36-60`); failures are listed to the owner afterwards. A status change is read-then-write with no lock (`b2bMarketplace.ts:511-536`); a double tap is caught by the "already confirmed" check. |
| Local code vs production | Routes 15–40 do not exist on production (H1). |
