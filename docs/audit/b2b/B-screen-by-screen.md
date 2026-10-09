# Report B — B2B screen-by-screen audit

One section per screen, tab, dialog or sheet. Every control on each screen has its own row in **Report C**; the "Controls" line here gives the row numbers so nothing is listed twice. Endpoints are detailed in **Report E**, findings in **Report H**.

Paths are relative to `customerapp/src/screens/b2b/` (app) and `admin1/src/` (admin) unless written in full.

**Line references:** a single line number is exact. A range marks where a block starts; where it ends is approximate, to within a few lines.

**Status words:** *Code only* = read, not executed. *Server verified (local)* = the API behind the screen was exercised on the local test server. *Not live* = needs a route that is missing on production (H1). No screen was run on a device or in a browser.

## Inventory

| # | Screen / tab / dialog | App | Role | File |
|---|---|---|---|---|
| 1 | B2B Home | Customer app | Buyer, Owner | `B2BHomeScreen.tsx` |
| 2 | All Categories | Customer app | Buyer | `B2BCategoriesScreen.tsx` |
| 3 | Category | Customer app | Buyer | `B2BCategoryScreen.tsx` |
| 4 | Business list | Customer app | Buyer | `B2BBusinessListScreen.tsx` |
| 5 | — Sort sheet | Customer app | Buyer | same file `:122-140` |
| 6 | Products / Services | Customer app | Buyer | `B2BItemsScreen.tsx` |
| 7 | — Sort sheet | Customer app | Buyer | same file `:166-178` |
| 8 | Search | Customer app | Buyer | `B2BSearchScreen.tsx` |
| 9 | Business profile | Customer app | Buyer, Owner | `B2BProfileScreen.tsx` |
| 10 | — Photo viewer | Customer app | Buyer | same file `:399-407` |
| 11 | — Review box | Customer app | Buyer | same file `:409-435` |
| 12 | — Chat window | Customer app | Buyer | same file `:438-472` |
| 13 | Request a quote | Customer app | Buyer | `B2BRequestQuoteScreen.tsx` |
| 14 | — Date picker | Customer app | Buyer | `B2BDatePicker.tsx` |
| 15 | — Option sheet (shared) | Customer app | Both | `B2BSelect.tsx` |
| 16 | My B2B | Customer app | Buyer | `MyB2BScreen.tsx` |
| 17 | Requests list | Customer app | Buyer, Owner | `B2BEnquiriesScreen.tsx` (routes `B2BEnquiries`, `MyB2BQuotes`) |
| 18 | Request detail | Customer app | Buyer, Owner | `B2BEnquiryDetailScreen.tsx` |
| 19 | Saved / Recent / My reviews / Received reviews | Customer app | Buyer, Owner | `B2BCollectionScreen.tsx` (four modes) |
| 20 | Business dashboard | Customer app | Owner | `B2BDashboardScreen.tsx` |
| 21 | Manage products | Customer app | Owner | `B2BManageItemsScreen.tsx` |
| 22 | Item form | Customer app | Owner | `B2BItemFormScreen.tsx` |
| 23 | My listings | Customer app | Owner | `MyB2BBusinessesScreen.tsx` |
| 24 | List / edit a business | Customer app | Owner | `EditB2BBusinessScreen.tsx` + `B2BProfileFields.tsx` |
| 25 | — Category dropdown | Customer app | Owner | `EditB2BBusinessScreen.tsx:343-392` |
| 26 | — Item box (drafts) | Customer app | Owner | `B2BItemDrafts.tsx:124-195` |
| 27 | Chats | Customer app | Owner | `MyB2BChatsScreen.tsx` |
| 28 | Chat room | Customer app | Owner | `B2BChatRoomScreen.tsx` |
| 29 | B2B bottom bar | Customer app | Both | `B2BTabBar.tsx` |
| 30 | Businesses tab | Admin | Admin | `routes/b2b.tsx` |
| 31 | — New Business dialog | Admin | Admin | `routes/b2b.tsx:458-470` |
| 32 | — Edit dialog | Admin | Admin | `routes/b2b.tsx:498-514` |
| 33 | — Details dialog | Admin | Admin | `routes/b2b.tsx:517-650` |
| 34 | — Approve / un-approve confirm | Admin | Admin | `routes/b2b.tsx:653-676` |
| 35 | — Image preview | Admin | Admin | `routes/b2b.tsx:679-700` |
| 36 | Sub-categories tab + dialog | Admin | Admin | `components/admin/B2BMarketplaceTabs.tsx:34-135` |
| 37 | Products & Services tab + dialog | Admin | Admin | same file `:141-294` |
| 38 | Quote Requests tab + dialog | Admin | Admin | same file `:300-357` |
| 39 | Reviews tab | Admin | Admin | same file `:362-393` |

**39 screens, tabs, dialogs and sheets audited.** Also identified and **not** audited in depth:

| Item | Why |
|---|---|
| `N2UHomeScreen.tsx`, `N2UCategoriesScreen.tsx`, `N2UProductScreen.tsx`; admin `routes/n2u.tsx` | An older B2B section. Its tab is commented out (`customerapp/src/navigation/AppNavigator.tsx:549-555`) and nothing navigates to it, so buyers cannot reach it (L8). |
| Worker app | Has no B2B screens. It only excludes B2B categories from the services a partner can register (`workerapp/src/screens/OnboardingScreen.tsx:369`). |
| Web customer / web worker apps (`CA-copy`, `WA-copy`) | Not present in this repository. The top level contains only `admin1`, `backend`, `customerapp`, `workerapp`, `docs`. |
| Admin Catalog (`routes/catalog.tsx`) | Shared with every category; only the B2B-specific effects are covered (Report C rows 303–304). |

---

## Customer app

### 1. B2B Home

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer and Owner |
| Screen name | B2B Home (`B2BMain`, a hidden tab) |
| File path | `B2BHomeScreen.tsx` |
| Purpose | Landing page of the B2B section: search, three ways in (businesses, products, services), popular categories, and "List your business" |
| Entry/navigation path | Home B2B tile, Services B2B card, View All "Explore", or the Home tab of the B2B bar (Report C rows 1–4, 8) |
| Buttons and controls | Report C rows 12–24 |
| Inputs and validations | None; the search bar only navigates |
| Frontend handler | `load` (`:31-44`), `openEntry` (`:56-59`) |
| API endpoint and method | `GET /b2b/categories` |
| Backend route/service | `b2bMarketplace.ts:49-109`; on a 404 the app builds the list from `GET /categories/b2b/subcategories` and `GET /b2b` (`b2bApi.ts:231-262`) |
| Database tables and fields | Reads `Subcategory` (categoryId `b2b`), `B2BSubCategory`, `B2BBusiness.category/subCategory` |
| Notifications/socket events | None |
| Success behavior | Up to four category tiles plus "More" |
| Error/loading/empty behavior | Reloads every time the screen gains focus and on pull-to-refresh. A failed load is logged; the tiles stay empty with no message |
| Related screens | All Categories, Category, Business list, Items, Search, List a business |
| Status | Code only. On production it runs on the fallback path |
| Evidence / line references | `:35,46,57-58,66,75,83,98,100,131,145,149,158,175` |

### 2. All Categories

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `B2BCategoriesScreen.tsx` |
| Purpose | Every B2B category in A–Z order, admin's and owner-typed together |
| Entry/navigation path | Categories tab of the B2B bar; "View All" / "More" on Home; "View All" in Search |
| Buttons and controls | Report C rows 25–27 |
| Inputs and validations | Search field filters locally on category and sub-category names |
| Frontend handler | `useFocusEffect` (`:17-27`) |
| API endpoint and method | `GET /b2b/categories` |
| Backend route/service | `b2bMarketplace.ts:49-109` |
| Database tables and fields | As screen 1 |
| Notifications/socket events | None |
| Success behavior | Rows with icon and name |
| Error/loading/empty behavior | Loading spinner; "No categories yet" or "No categories match …" |
| Related screens | Category; admin Catalog and Sub-categories tab are where the list comes from |
| Status | Server verified (local). Not live (fallback on production) |
| Evidence / line references | `:17-27,32-33,38,40,44,54` |

### 3. Category

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `B2BCategoryScreen.tsx` |
| Purpose | One category: its sub-categories, businesses, products and services |
| Entry/navigation path | A category tile or row; a B2B card on the main app's View All page |
| Buttons and controls | Report C rows 28–38 |
| Inputs and validations | None |
| Frontend handler | `useFocusEffect` (`:33-52`), `toggleSave` (`useSaveToggle.ts`), `requestQuoteFor` (`:54-57`) |
| API endpoint and method | `GET /b2b/categories`, `GET /b2b?category=&sort=rating`, `GET /b2b/items?category=`, `POST /b2b/:id/save` |
| Backend route/service | `b2bMarketplace.ts:49,180,678`; `b2b.ts:96` |
| Database tables and fields | Reads `B2BBusiness`, `B2BItem`; writes `B2BSavedBusiness` |
| Notifications/socket events | None |
| Success behavior | Three tabs; sub-category chips open a filtered business list |
| Error/loading/empty behavior | "No <name> businesses yet… once they are listed and verified" |
| Related screens | Business list, Profile, Request a quote |
| Status | Businesses tab: server verified (local). Products, Services and the heart: not live |
| Evidence / line references | `:33-39,56,62-63,72,96,105,108,114-115,132` |

### 4–5. Business list and its sort sheet

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `B2BBusinessListScreen.tsx` |
| Purpose | Business results for "near you", a category, a sub-category, or a search with filters |
| Entry/navigation path | Home "Businesses" and "Verified Businesses"; Category "View All" and sub-category chips; Search "Apply"; My B2B "Find businesses" |
| Buttons and controls | Report C rows 39–47 |
| Inputs and validations | Type chips (single choice); sort (Relevance, Rating, Nearest, Newest). "Nearest" sends the phone's position |
| Frontend handler | `load` (`:38-64`) |
| API endpoint and method | `GET /b2b` with `category`, `subCategory`, `businessType`, `q`, `location`, `minRating`, `openNow`, `sort`, `lat`, `lng` |
| Backend route/service | `b2b.ts:96-214`. Text search matches every word against name, category, sub-category, description, address, tags and item names (`:115-132`) |
| Database tables and fields | Reads `B2BBusiness` (approved only), `B2BSavedBusiness` |
| Notifications/socket events | None |
| Success behavior | Cards with photo, name, category, rating (only when there are reviews), distance, open/closed |
| Error/loading/empty behavior | Pull to refresh; empty state when nothing matches |
| Related screens | Profile; admin Businesses tab controls approval and "Sponsored" (which puts a listing first under Relevance) |
| Status | Server verified (local) for filters and sorting. Whole list returned with no paging (M9). Rating sort affected by M7 |
| Evidence / line references | `:13-19,42,79,83,85,105,116-117,124,134` |

### 6–7. Products / Services and its sort sheet

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `B2BItemsScreen.tsx` |
| Purpose | Items across all businesses, or one business's catalogue when opened with `businessId` |
| Entry/navigation path | Home "Products"/"Services"; Profile "View all N"; Search "Apply" in the Products or Services scope |
| Buttons and controls | Report C rows 48–57 |
| Inputs and validations | Search text; category chip; sort (Newest, Price low–high, Price high–low) |
| Frontend handler | `load` (`:45-66`), `requestQuoteFor` (`:71-75`) |
| API endpoint and method | `GET /b2b/items` with `type`, `q`, `category`, `businessId`, `minPrice`, `maxPrice`, `sort`; `GET /b2b/categories` for the chips |
| Backend route/service | `b2bMarketplace.ts:180-213`. Only active items of approved businesses; 200 at most |
| Database tables and fields | Reads `B2BItem`, `B2BBusiness` |
| Notifications/socket events | None |
| Success behavior | Item rows with price "on request" when blank; "+" opens the quote form |
| Error/loading/empty behavior | On production the call 404s and the app shows an empty list (`b2bApi.ts:311`) |
| Related screens | Owner's Manage products and Item form; admin Products & Services tab |
| Status | Not live |
| Evidence / line references | `:10-14,42,47,72,90,99-100,107,109,128,160,168,172` |

### 8. Search

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `B2BSearchScreen.tsx` |
| Purpose | One search box with a scope (businesses, products, services) and filters |
| Entry/navigation path | Search bar or mic on B2B Home; search icon on a Category |
| Buttons and controls | Report C rows 58–74 |
| Inputs and validations | Text; location text; business types (multi); category; minimum rating; price range (digits only) |
| Frontend handler | Live count effect (`:86-104`), `apply` (`:106-143`), `clearRecent` (`:116-118`), `reset` |
| API endpoint and method | `GET /b2b` or `GET /b2b/items` to count matches before applying |
| Backend route/service | `b2b.ts:96`, `b2bMarketplace.ts:180` |
| Database tables and fields | Reads only. Recent searches are kept on the phone (`AsyncStorage`), not on the server |
| Notifications/socket events | None |
| Success behavior | The button reads "Apply Filters (n results)"; applying opens the Business list or Items with the filters |
| Error/loading/empty behavior | A failed count leaves the button without a number |
| Related screens | Business list, Items |
| Status | Businesses scope: server verified (local). Products/Services scope: not live |
| Evidence / line references | `:73-78,92,95,112,117,124,134,159,172,176,181,191,200,203,211,214,221,225,227,237,244,246,254,272,274,281` |

### 9–12. Business profile, photo viewer, review box, chat window

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer; the owner sees their own listing with "Manage this business" instead of "Request Quote" |
| File path | `B2BProfileScreen.tsx` |
| Purpose | Everything about one listing and every way to contact it |
| Entry/navigation path | Any business card, item row, review, or "View business" on a request |
| Buttons and controls | Report C rows 75–100 |
| Inputs and validations | Review: 1–5 stars, optional comment. Chat: non-empty text |
| Frontend handler | `load` (`:62-81`), `toggleSave` (`:117-125`), `share`, `call`, `whatsApp`, `directions` (`:127-163`), `sendChat` (`:168-178`), `saveReview` (`:186-197`) |
| API endpoint and method | `GET /b2b/:id`; `POST /b2b/:id/view`; `POST /b2b/:id/save`; `GET` and `POST /b2b/:id/chat`; `POST /b2b/:id/reviews` |
| Backend route/service | `b2bMarketplace.ts:562-593,634-700`; `b2b.ts:450-473,562-603` |
| Database tables and fields | Reads `B2BBusiness`, `B2BItem`, `B2BReview`, `B2BSavedBusiness`. Writes `B2BBusiness.views`, `B2BSavedBusiness`, `Message`, `B2BReview`, then `B2BBusiness.rating/reviews` |
| Notifications/socket events | None from this screen. A chat message does **not** notify the owner (H2) |
| Success behavior | Reloads on focus, so a new review or an owner's edit shows on return. Views are counted once per visit, not for the owner |
| Error/loading/empty behavior | "Business not found… removed, or is not approved yet" on 404. Chat: "Could not load messages" or "No messages yet". Alerts for a missing phone or WhatsApp number |
| Related screens | Owner's Chats and Chat room (the other side of the chat); owner's dashboard counters; admin Reviews tab |
| Status | Loading, views, review rules: server verified (local). Chat: H2, L4. Brochure link: H7. Saving and reviews: not live |
| Evidence / line references | `:62-96,117-197,221-228,264-272,282,319-323,338,345,359,389,401,415-433,442,467-468` |

### 13–15. Request a quote, date picker, option sheet

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `B2BRequestQuoteScreen.tsx`, `B2BDatePicker.tsx`, `B2BSelect.tsx` |
| Purpose | Send a structured request to a business. Nothing is bought or paid here |
| Entry/navigation path | "Request Quote" on a profile; "+" on any product or service |
| Buttons and controls | Report C rows 101–113, 238–240 |
| Inputs and validations | Item (chosen or typed) required; quantity > 0 required; delivery date required; budget, notes and attachment optional; attachment under 10 MB (app-side only) |
| Frontend handler | `submit` (`:93-131`), `pickAttachment` (`:74-91`), `chooseType` (`:61-65`) |
| API endpoint and method | `GET /b2b/:id` (to list the business's items); storage upload for the attachment; `POST /b2b/:id/quote` |
| Backend route/service | `b2b.ts:476-531` |
| Database tables and fields | Creates `B2BQuote`: `requestType`, `itemId`, `itemName`, `quantity`, `unit`, `deliveryDate` (text), `budgetRange`, `message`, `attachment`, `status='Pending'` |
| Notifications/socket events | Owner: `Notification` row and a push with `type:'b2b_quote'`, `audience:'owner'` |
| Success behavior | Alert "Request sent… You will see their quote under My B2B", then back |
| Error/loading/empty behavior | Named alert for each missing field; spinner on the button; a failed upload stops the request; the server's message on refusal |
| Related screens | Owner's Requests list and Request detail; admin Quote Requests tab |
| Status | Server verified (local). On production the older server stores only the message, so the app folds the fields into text (`b2bApi.ts:319-331`). Findings M1, L2, H6, H7 |
| Evidence / line references | `:16-21,45,50-57,74-91,93-131,138,165,174,179,190,196,200,208,213,226,231,242` |

### 16. My B2B

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer |
| File path | `MyB2BScreen.tsx` |
| Purpose | The buyer's own activity: counters, shortcuts, recent requests |
| Entry/navigation path | "My B2B" tab of the B2B bar |
| Buttons and controls | Report C rows 114–124 |
| Inputs and validations | None |
| Frontend handler | `load` (`:20-29`) |
| API endpoint and method | `GET /b2b/my-summary` |
| Backend route/service | `b2bMarketplace.ts:367-388` |
| Database tables and fields | Counts `B2BQuote` by status, `B2BSavedBusiness`, `B2BReview` for the caller |
| Notifications/socket events | None; reloads on focus and pull-to-refresh |
| Success behavior | My Enquiries (Pending), My Quotes (Quote Received), My Orders (Confirmed) |
| Error/loading/empty behavior | On production the route is missing and every counter shows 0 (`b2bApi.ts:334-336`) |
| Related screens | Requests list, Collection |
| Status | Not live. "My Orders" is a status filter, not orders (M4) |
| Evidence / line references | `:22,31,36-38,42-44,47,51,55,62,89,98,102` |

### 17. Requests list

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer (`mode:'buyer'`) or Owner (`mode:'owner'`) |
| File path | `B2BEnquiriesScreen.tsx` |
| Purpose | The requests I sent, or the requests my listings received |
| Entry/navigation path | My B2B counters; dashboard counters and quick actions; "View Leads" on a listing; a tapped B2B push notification |
| Buttons and controls | Report C rows 125–128 |
| Inputs and validations | Status chips filter the loaded list on the phone |
| Frontend handler | `load` (`:30-41`) |
| API endpoint and method | Buyer: `GET /b2b/my-enquiries`. Owner: `GET /b2b/my-quotes` |
| Backend route/service | `b2bMarketplace.ts:356-364`; `b2b.ts:231-254` |
| Database tables and fields | Reads `B2BQuote` with business and customer |
| Notifications/socket events | None; reloads on focus and pull-to-refresh |
| Success behavior | Rows with item, quantity, the other party, status, quoted price |
| Error/loading/empty behavior | "Nothing here yet" |
| Related screens | Request detail |
| Status | Owner side: server verified (local) and available on production. Buyer side: not live (shows empty) |
| Evidence / line references | `:11-17,24,28,32,43,51,55,67,76` |

### 18. Request detail

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer or Owner |
| File path | `B2BEnquiryDetailScreen.tsx` |
| Purpose | One request. Owner: price it, revise, or decline. Buyer: confirm or decline once a quote exists |
| Entry/navigation path | A row in the Requests list, My B2B, or the dashboard |
| Buttons and controls | Report C rows 129–138 |
| Inputs and validations | Owner: a price or a note is required |
| Frontend handler | `sendReply` (`:44-59`), `setStatus` (`:61-84`) |
| API endpoint and method | `PUT /b2b/quotes/:id/reply`; `PUT /b2b/quotes/:id/status` |
| Backend route/service | `b2bMarketplace.ts:463-553` |
| Database tables and fields | Updates `B2BQuote.quotedPrice`, `ownerReply`, `repliedAt`, `status` |
| Notifications/socket events | The other party gets a `Notification` row and a push each time |
| Success behavior | The page updates from the server's reply; "Quote sent" alert for the owner |
| Error/loading/empty behavior | Buttons disabled while a request is in flight; the server's message on refusal |
| Related screens | The other party's Request detail and counters; admin Quote Requests tab |
| Status | Server verified (local) P17–P23. Not live. The page is a snapshot and never refetches (M5); no withdraw for the buyer (M12); rejected can be reopened through the API (M2); confirmation creates nothing further (M4) |
| Evidence / line references | `:22-29,39-42,44-84,93,109,112,119-128,138-183` |

### 19. Saved / Recent / My reviews / Received reviews

| Field | Details |
|---|---|
| Application / Role | Customer app · Buyer (saved, recent, my reviews) and Owner (received reviews) |
| File path | `B2BCollectionScreen.tsx` |
| Purpose | Four simple lists behind one screen |
| Entry/navigation path | My B2B tiles; dashboard "Reviews" and "View Reviews" |
| Buttons and controls | Report C rows 139–144 |
| Inputs and validations | None |
| Frontend handler | `load` (`:33-46`), `removeReview` (`:50-66`) |
| API endpoint and method | `GET /b2b/saved`, `/b2b/my-reviews`, `/b2b/received-reviews`; `DELETE /b2b/reviews/:id`; `POST /b2b/:id/save`. "Recent" reads the phone's storage (`b2bRecent.ts`) |
| Backend route/service | `b2bMarketplace.ts:287-343,678` |
| Database tables and fields | Reads `B2BSavedBusiness`, `B2BReview`; deletes `B2BReview` then recalculates the business rating |
| Notifications/socket events | None |
| Success behavior | Lists; deleting a review removes the row |
| Error/loading/empty behavior | A distinct empty message per mode |
| Related screens | Profile; admin Reviews tab |
| Status | Not live except "Recent" |
| Evidence / line references | `:36-39,48,51-61,68,73,84,89,107,125,127,133,136` |

### 20. Business dashboard

| Field | Details |
|---|---|
| Application / Role | Customer app · Owner |
| File path | `B2BDashboardScreen.tsx` |
| Purpose | The owner's home: counters for a chosen period, quick actions, recent requests |
| Entry/navigation path | "Profile" tab of the B2B bar; "Manage this business" on the owner's own profile |
| Buttons and controls | Report C rows 145–165 |
| Inputs and validations | Period: 7, 30, 90 days or 12 months |
| Frontend handler | `load` (`:30-39`) |
| API endpoint and method | `GET /b2b/owner-summary?days=` |
| Backend route/service | `b2bMarketplace.ts:392-429`. On a 404 the app builds the figures from `GET /b2b/my-businesses` and `GET /b2b/my-quotes` (`b2bApi.ts:351-372`) |
| Database tables and fields | Reads the caller's `B2BBusiness`, counts `B2BQuote` by status in the period, counts `B2BItem` |
| Notifications/socket events | None; reloads on focus |
| Success behavior | Six counters and eight quick actions |
| Error/loading/empty behavior | "You have not listed a business yet" with a button to the form |
| Related screens | Everything on the owner side |
| Status | Server verified (local). On production: fallback figures, Products shows 0. "Leads" is profile views (M11); "Orders" is a status filter (M4) |
| Evidence / line references | `:16-21,32,41,48-64,69,73,80-82,87,105-107,114,135,148,154` |

### 21. Manage products

| Field | Details |
|---|---|
| Application / Role | Customer app · Owner |
| File path | `B2BManageItemsScreen.tsx` |
| Purpose | Every product and service across the owner's listings: show, hide, edit, delete |
| Entry/navigation path | Dashboard "Products", "Manage Products"; the business form when editing |
| Buttons and controls | Report C rows 166–173 |
| Inputs and validations | None |
| Frontend handler | `load` (`:18-27`), `setActive` (`:31-40`), `remove` (`:42-58`) |
| API endpoint and method | `GET /b2b/my-items`; `PUT /b2b/items/:id { active }`; `DELETE /b2b/items/:id` |
| Backend route/service | `b2bMarketplace.ts:216-281` |
| Database tables and fields | Reads, updates and deletes `B2BItem` |
| Notifications/socket events | None |
| Success behavior | A hidden item disappears from buyers' lists at their next load |
| Error/loading/empty behavior | "Nothing listed yet" with an add button; alerts on failure |
| Related screens | Buyers' Items, Category and Profile; admin Products & Services tab |
| Status | Server verified (local) including ownership (P14). Not live |
| Evidence / line references | `:20,29,35,38,43-53,64,67-69,80,84-86,94,99` |

### 22. Item form

| Field | Details |
|---|---|
| Application / Role | Customer app · Owner |
| File path | `B2BItemFormScreen.tsx` |
| Purpose | Add or edit one product or service |
| Entry/navigation path | Dashboard "Add Product/Service"; Manage products "Add" or an item |
| Buttons and controls | Report C rows 174–187 |
| Inputs and validations | Business (new items) and name required; price and minimum order are digits and dot; tag 30 characters |
| Frontend handler | `save` (`:52-86`), `pickPhoto` (`:47-50`) |
| API endpoint and method | `GET /b2b/my-businesses`; storage upload; `POST /b2b/:id/items` or `PUT /b2b/items/:id` |
| Backend route/service | `b2bMarketplace.ts:226-263,595-619` |
| Database tables and fields | `B2BItem`: `type`, `name`, `description`, `price`, `unit`, `moq`, `moqUnit`, `tag`, `images`, `category` (defaults to the business's) |
| Notifications/socket events | None |
| Success behavior | Goes back; the list reloads on focus |
| Error/loading/empty behavior | "List a business first" when the owner has none |
| Related screens | Manage products |
| Status | Server verified (local). Not live |
| Evidence / line references | `:38,48,54,58,74,77-81,89,94-95,105,110-115,124,132,135,140,144,152,156,162,167,180,195` |

### 23. My listings

| Field | Details |
|---|---|
| Application / Role | Customer app · Owner |
| File path | `MyB2BBusinessesScreen.tsx` |
| Purpose | The owner's listings with their approval state and view counts |
| Entry/navigation path | Profile "My B2B Posts"; dashboard business row and "Update Profile" |
| Buttons and controls | Report C rows 188–196 |
| Inputs and validations | Filter: All, Verified, Pending |
| Frontend handler | `fetchMyBusinesses` (`:33-45`), `handleDelete` (`:71-91`) |
| API endpoint and method | `GET /b2b/my-businesses`; `DELETE /b2b/:id` |
| Backend route/service | `b2b.ts:217-228,534-559` |
| Database tables and fields | Reads `B2BBusiness`; delete cascades to requests, chats, items, reviews, saves |
| Notifications/socket events | None; reloads on focus |
| Success behavior | Cards show "VERIFIED" or "PENDING REVIEW", views, contact details |
| Error/loading/empty behavior | Retry on a failed load; empty state with an add button |
| Related screens | Business form; Requests list; admin Businesses tab |
| Status | Server verified (local). Findings H4 (delete), M11 ("View Leads") |
| Evidence / line references | `:36,47-52,60-69,71-91,111,121,138-140,150,196,214,232,270,381-382,392,401` |

### 24–26. List / edit a business, category dropdown, item box

| Field | Details |
|---|---|
| Application / Role | Customer app · Owner (any signed-in user can list a business) |
| File path | `EditB2BBusinessScreen.tsx`, `B2BProfileFields.tsx`, `B2BItemDrafts.tsx` |
| Purpose | Create a listing, optionally with its products and services, or edit one |
| Entry/navigation path | "List your business" on B2B Home; "Add Business" on the dashboard; "Edit Details" on a listing |
| Buttons and controls | Report C rows 197–229 |
| Inputs and validations | Required: name, category, location. Email must look valid. Phone numbers exactly 10 digits. WhatsApp at least 10 digits. Opening hours both or neither. Photos 5 at most. Each problem is named in an alert (`:226-241`) |
| Frontend handler | `handleUpdate` (`:220-320`), `handleUseCurrentLocation` (`:100-143`), `handlePickImages` (`:179-198`), `pickBrochure` (`:205-218`), `profileExtraPayload` (`B2BProfileFields.tsx:42-56`), `saveItemDrafts` (`B2BItemDrafts.tsx:36-60`) |
| API endpoint and method | `GET /b2b/categories` and `GET /b2b` (for the category list); storage uploads; `POST /b2b` or `PUT /b2b/:id`; then `POST /b2b/:id/items` per drafted item |
| Backend route/service | `b2b.ts:298-362,365-444`; `b2bMarketplace.ts:595-619` |
| Database tables and fields | `B2BBusiness`: all profile and contact fields. New listings are saved with `isVerified=false`, `isSponsored=false`, `rating=0` whatever is sent (P00) |
| Notifications/socket events | None when listing. Admin is not notified of a new listing waiting for approval |
| Success behavior | New: "submitted… live once verified by our team", plus the names of any items that failed to save. Edit: "Business updated successfully" |
| Error/loading/empty behavior | Location alerts for denied permission or no address; the server's message on failure |
| Related screens | Admin Businesses tab (approval); buyers see the listing only after approval |
| Status | Listing create/edit: server verified (local). Items and sub-category: not live. Findings M3 (edits to an approved listing are not re-reviewed), M10, H7 |
| Evidence / line references | `:46-100,100-143,179-198,205-218,220-320,325-530`; `B2BProfileFields.tsx:42-56,111,121-170`; `B2BItemDrafts.tsx:36-60,74,83,103-191` |

### 27–28. Chats and Chat room

| Field | Details |
|---|---|
| Application / Role | Customer app · Owner |
| File path | `MyB2BChatsScreen.tsx`, `B2BChatRoomScreen.tsx` |
| Purpose | See which buyers have written, and answer them |
| Entry/navigation path | Dashboard "Chats" |
| Buttons and controls | Report C rows 230–237 |
| Inputs and validations | Non-empty text |
| Frontend handler | `fetchThreads` (`MyB2BChatsScreen.tsx:22-33`); `fetchMessages`, `handleSend` (`B2BChatRoomScreen.tsx:25-57`) |
| API endpoint and method | `GET /b2b/my-chats`; `GET` and `POST /b2b/:id/chat/:customerId` |
| Backend route/service | `b2b.ts:263-295,608-690` |
| Database tables and fields | Reads and creates `Message`; creates a `Notification` for the buyer on a reply |
| Notifications/socket events | Reply: in-app notification only, no push. No socket. The thread list reloads on focus; the room loads once |
| Success behavior | The sent line is appended |
| Error/loading/empty behavior | Retry on a failed load; "Failed to send message" alert |
| Related screens | Buyer's chat window on the profile |
| Status | Server verified (local) P09. Findings H2, H3 |
| Evidence / line references | `MyB2BChatsScreen.tsx:24,35,52,59,74`; `B2BChatRoomScreen.tsx:27,39-41,43-57,63,74,107,125-132` |

### 29. B2B bottom bar

| Field | Details |
|---|---|
| Application / Role | Customer app · Both |
| File path | `B2BTabBar.tsx`; swapped in by `customerapp/src/navigation/AppNavigator.tsx:331-345` |
| Purpose | While a B2B tab is active, the app's bottom bar shows Home, Categories, My B2B, Profile |
| Buttons and controls | Report C rows 8–11 |
| Status | Code only |
| Evidence / line references | `:8-16,37` |

---

## Admin panel

All tabs are on one page, `/b2b`, shown to admins whose role has `page.b2b` (`components/admin/AppSidebar.tsx:36`).

### 30–35. Businesses tab and its dialogs

| Field | Details |
|---|---|
| Application / Role | Admin panel · Admin |
| File path | `routes/b2b.tsx` |
| Purpose | Every listing, approved or not: create, edit, approve, sponsor, delete |
| Entry/navigation path | Sidebar "B2B Businesses" |
| Buttons and controls | Report C rows 242–276 |
| Inputs and validations | The Create and Save buttons need only a name. The server also needs category and location (`b2b.ts:314-317`). No format checks on email or phone |
| Frontend handler | `verifyMutation`, `createMutation`, `updateMutation`, `deleteMutation` (`:91-129`), `handleConfirmVerification` (`:131-134`) |
| API endpoint and method | `GET /b2b?includeUnverified=true`; `POST /b2b`; `PUT /b2b/:id`; `DELETE /b2b/:id`; `GET /categories/b2b/subcategories`; `GET /b2b/subcategories` |
| Backend route/service | `b2b.ts:96,298,365,534` |
| Database tables and fields | `B2BBusiness`, including `isVerified`, `isSponsored` and, at creation only, `rating`/`reviews` |
| Notifications/socket events | Email to the owner on first approval. No in-app notification or push to the owner for approval, un-approval, edits or deletion |
| Success behavior | Toasts: created, updated, deleted, verified/unverified; the table refetches |
| Error/loading/empty behavior | **No error handling on any of the four mutations** (M6): a refusal shows nothing |
| Related screens | Owner's My listings (state shows on next load); every buyer screen (a listing appears or disappears on next load) |
| Status | Server verified (local). Findings M6, M7 (default rating 5), M8 (no owner field), H4 (delete) |
| Evidence / line references | `:24-30,52-73,91-134,192-206,218-460,460-470,484-488,510-511,544-557,617,631-670,692` |

### 36. Sub-categories tab

| Field | Details |
|---|---|
| File path | `components/admin/B2BMarketplaceTabs.tsx:34-135` |
| Purpose | The second level under each B2B category |
| Buttons and controls | Report C rows 277–286 |
| Inputs and validations | Category and name required |
| API endpoint and method | `GET`, `POST`, `PUT`, `DELETE /b2b/subcategories` |
| Backend route/service | `b2bMarketplace.ts:112-172` |
| Database tables and fields | `B2BSubCategory`; a rename also updates `B2BBusiness.category/subCategory` and `B2BItem.category` |
| Success behavior | Toasts; the table refetches. Apps show the change at their next load of categories |
| Error/loading/empty behavior | The server's message in a toast |
| Status | Server verified (local). Not live |

### 37. Products & Services tab

| Field | Details |
|---|---|
| File path | `components/admin/B2BMarketplaceTabs.tsx:141-294` |
| Purpose | Every item on the platform, for moderation; admins can also add items to any listing |
| Buttons and controls | Report C rows 287–296 |
| API endpoint and method | `GET /b2b/admin/items`; `POST /b2b/:id/items`; `PUT`, `DELETE /b2b/items/:id` |
| Backend route/service | `b2bMarketplace.ts:441-447,243-281,595-619` |
| Database tables and fields | `B2BItem` |
| Error/loading/empty behavior | Toasts on failure; the list stops at the latest 1,000 |
| Status | Server verified (local). Not live |

### 38. Quote Requests tab

| Field | Details |
|---|---|
| File path | `components/admin/B2BMarketplaceTabs.tsx:300-357` |
| Purpose | See every request and its answer |
| Buttons and controls | Report C rows 297–300 |
| API endpoint and method | `GET /b2b/admin/quotes` |
| Backend route/service | `b2bMarketplace.ts:432-438` |
| Database tables and fields | Reads the latest 500 `B2BQuote` |
| Status | Read-only: an admin cannot reply, decline or close (M8). Not live |

### 39. Reviews tab

| Field | Details |
|---|---|
| File path | `components/admin/B2BMarketplaceTabs.tsx:362-393` |
| Purpose | Moderate reviews |
| Buttons and controls | Report C rows 301–302 |
| API endpoint and method | `GET /b2b/admin/reviews`; `DELETE /b2b/reviews/:id` |
| Backend route/service | `b2bMarketplace.ts:450-460,325-343` |
| Database tables and fields | Deletes `B2BReview`, then recalculates `B2BBusiness.rating/reviews` |
| Status | Server verified (local). Not live |
