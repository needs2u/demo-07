# Report C — B2B button-by-button action register

One row per control a person can tap, type into or switch. Paths are relative to `customerapp/src/screens/b2b/` for the app and `admin1/src/` for admin unless written in full. Line numbers are from commit `c67a257`.

**Status column**

- **Works (local)** — the server side of this action was exercised on the local test server (Report I) and behaved as described. The screen itself was not run on a device.
- **Code only** — read in the source, not executed.
- **Issue** — see the finding id in Report H.
- **Not live** — depends on a route that returns 404 on production today (H1).

No control in this register was verified on a real device or in a browser.

## Customer app — roles: Buyer and Owner (same app, same account)

### Entry points outside the B2B section

| # | Screen | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|---|
| 1 | Home | B2B category tile | `../HomeScreen.tsx:830` | Opens the B2B section | — | `B2BMain` | Code only |
| 2 | Services | B2B card / "Explore Now" | `../ServicesScreen.tsx:487` | Opens the B2B section | — | `B2BMain` | Code only |
| 3 | Services | A B2B service row | `../ServicesScreen.tsx:582` | Opens the B2B section | — | `B2BMain` | Code only |
| 4 | View All | "Explore" on the B2B section | `../CategoriesScreen.tsx:465` | Opens the B2B section | — | `B2BMain` | Code only |
| 5 | View All | A B2B category card | `../CategoriesScreen.tsx` (`handleSubcategoryBook`) | Opens that category | — | `B2BCategory { name }` | Code only |
| 6 | Profile | "My B2B Posts" | `../ProfileScreen.tsx:384` | Opens the owner's listings | — | `MyB2BBusinesses` | Code only |
| 7 | Any | Tap a B2B push notification | `../../navigation/AppNavigator.tsx:689-692` | Opens the request list for that side | — | `B2BEnquiries { mode }` — the list, not the request (M5) | Issue M5 |

### B2B bottom bar (`B2BTabBar.tsx`)

| # | Control | File:line | Result | Status |
|---|---|---|---|---|
| 8 | Home | `B2BTabBar.tsx:37` | `B2BMain` | Code only |
| 9 | Categories | `:37` | `B2BCategories` | Code only |
| 10 | My B2B | `:37` | `MyB2B` | Code only |
| 11 | Profile | `:37` | `B2BDashboard` (the owner dashboard) | Code only |

### B2B Home (`B2BHomeScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 12 | Back arrow | `:75` | Leaves the B2B section | — | `HomeTab` | Code only |
| 13 | Location text | `:83` | Opens the address page | — | `Address` | Code only |
| 14 | Search bar | `:98` | Opens search | — | `B2BSearch` | Code only |
| 15 | Mic | `:100` | Voice search; the spoken text becomes the query | — | `B2BSearch { query }` | Code only |
| 16 | "Businesses" entry | `:57,109` | Opens the business list | — | `B2BBusinessList "Businesses Near You"` | Code only |
| 17 | "Products" entry | `:58,109` | Opens products | — | `B2BItems { type:'product' }` | Not live |
| 18 | "Services" entry | `:58,109` | Opens services | — | `B2BItems { type:'service' }` | Not live |
| 19 | "View All" (Popular Categories) | `:131` | Opens all categories | — | `B2BCategories` | Code only |
| 20 | A category tile | `:145` | Opens that category | — | `B2BCategory { name }` | Code only |
| 21 | "More" tile | `:149` | Opens all categories | — | `B2BCategories` | Code only |
| 22 | "Verified Businesses" card | `:158` | Business list sorted by rating | `GET /b2b?sort=rating` | `B2BBusinessList` | Works (local) |
| 23 | "List your business" card | `:175` | Opens the new-listing form | — | `EditB2BBusiness` | Code only |
| 24 | Pull to refresh | `:66` | Reloads categories | `GET /b2b/categories` | List refreshed | Not live (falls back) |

### All Categories (`B2BCategoriesScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 25 | Back | `:38` | Back, or to B2B Home if there is nothing to go back to | — | — | Code only |
| 26 | Search field | `:40` | Filters the list as you type (category and sub-category names) | None (local filter) | List narrows; "No categories match …" when empty | Code only |
| 27 | A category row | `:54` | Opens that category | — | `B2BCategory { name }` | Code only |

### Category (`B2BCategoryScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 28 | Back | `:62` | Back | — | — | Code only |
| 29 | Search icon | `:63` | Search within this category | — | `B2BSearch { category }` | Code only |
| 30 | Tab: Businesses | `:72` | Shows businesses | `GET /b2b?category=&sort=rating` (on open) | — | Works (local) |
| 31 | Tab: Products | `:72` | Shows products in the category | `GET /b2b/items?category=` (on open) | — | Not live |
| 32 | Tab: Services | `:72` | Shows services in the category | Same call, filtered | — | Not live |
| 33 | A sub-category chip | `:96` | Business list for it | — | `B2BBusinessList { category, subCategory }` | Code only |
| 34 | "View All" | `:105` | Full business list for the category | — | `B2BBusinessList { category }` | Code only |
| 35 | A business card | `:114` | Opens the profile | — | `B2BProfile { id }` | Code only |
| 36 | Heart on a business card | `:115` | Saves or un-saves | `POST /b2b/:id/save { saved }` | Heart flips at once; flips back with "Could not update" on failure | Not live |
| 37 | A product or service row | `:132` | Opens the business that lists it | — | `B2BProfile { id }` | Code only |
| 38 | "+" on a product or service | `:56` | Opens the quote form with that item chosen | — | `B2BRequestQuote { businessId, item }` | Code only |

### Business list (`B2BBusinessListScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 39 | Back | `:79` | Back | — | — | Code only |
| 40 | "Sort" | `:79` | Opens the sort sheet | — | Sheet | Code only |
| 41 | Chip "All" | `:83` | Clears the type filter | `GET /b2b` | List reloads | Works (local) |
| 42 | Chips Manufacturers / Suppliers / Wholesalers / Retailers / Service Providers | `:85` | Filters by business type; tapping the active one clears it | `GET /b2b?businessType=` | List reloads | Works (local) |
| 43 | Sort option: Relevance / Rating / Nearest / Newest | `:134` | Sets the order and closes the sheet | `GET /b2b?sort=` (`lat`,`lng` sent for Nearest) | List reloads | Works (local) |
| 44 | Tap outside the sheet | `:124` | Closes it | — | — | Code only |
| 45 | A business card | `:116` | Opens the profile | — | `B2BProfile { id }` | Code only |
| 46 | Heart | `:117` | Saves or un-saves | `POST /b2b/:id/save` | As row 36 | Not live |
| 47 | Pull to refresh | `:105` | Reloads | `GET /b2b` | — | Works (local) |

### Products / Services (`B2BItemsScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 48 | Back | `:128` | Back | — | — | Code only |
| 49 | Products / Services switch | `:90` | Changes the type | `GET /b2b/items?type=` | List reloads | Not live |
| 50 | Search field | `:99` | Searches items and the business name | `GET /b2b/items?q=` | List reloads | Not live |
| 51 | Sort button | `:100` | Opens the sort sheet | — | Sheet | Code only |
| 52 | Sort option: Newest / Price low–high / Price high–low | `:172` | Sets the order | `GET /b2b/items?sort=` | List reloads | Not live |
| 53 | Chip "All" | `:107` | Clears the category | `GET /b2b/items` | — | Not live |
| 54 | A category chip | `:109` | Filters by category; tapping again clears | `GET /b2b/items?category=` | — | Not live |
| 55 | An item | `:160` | Opens its business | — | `B2BProfile { id }` | Code only |
| 56 | "+" on an item | `:72` | Opens the quote form with that item | — | `B2BRequestQuote` | Code only |
| 57 | Tap outside the sheet | `:168` | Closes it | — | — | Code only |

### Search (`B2BSearchScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 58 | Back | `:176` | Back, or to B2B Home | — | — | Code only |
| 59 | Search field | `:181` | Text to search for | Live count: `GET /b2b?q=…` or `GET /b2b/items?q=…` (`:92,95`) | Updates the number on the Apply button | Works (local) for businesses |
| 60 | Mic | `:184` | Voice input into the field | — | — | Code only |
| 61 | Scope: Businesses / Products / Services | `:191` | What to search | — | Changes which filters show | Code only |
| 62 | "Clear All" (recent searches) | `:200,117` | Removes the saved recent searches | Phone storage only | List emptied | Code only |
| 63 | A recent search chip | `:203` | Runs that search | — | Results page | Code only |
| 64 | "View All" (categories) | `:211` | Opens all categories | — | `B2BCategories` | Code only |
| 65 | A category tile | `:214` | Opens that category | — | `B2BCategory` | Code only |
| 66 | "Reset" (filters) | `:221` | Clears every filter | — | — | Code only |
| 67 | A filter heading | `:159` | Opens or closes that filter | — | — | Code only |
| 68 | Location field | `:225` | Area or city to match in the address | Sent as `location` | — | Works (local) |
| 69 | "Use <city>" hint | `:227` | Fills the location with the user's city | — | — | Code only |
| 70 | Business type chips | `:237` | Multi-select of types | Sent as `businessType` (comma list) | — | Works (local) |
| 71 | Category chips | `:244-246` | One category, or All | Sent as `category` | — | Works (local) |
| 72 | Rating chips | `:254` | Minimum rating | Sent as `minRating` | — | Works (local); see M7 |
| 73 | Min ₹ / Max ₹ fields | `:272,274` | Price range, digits only (Products/Services scope) | Sent as `minPrice`, `maxPrice` | — | Not live |
| 74 | "Apply Filters (n results)" | `:281,172` | Saves the text to recent searches and opens the results | — | `B2BBusinessList` or `B2BItems` with the filters | Code only |

### Business profile (`B2BProfileScreen.tsx`)

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 75 | (Opening the page) | `:62-88` | Loads the listing; counts a view | `GET /b2b/:id`, `POST /b2b/:id/view` | "Business not found" with Go Back on 404 | Works (local) |
| 76 | Back | `:221` | Back | — | — | Code only |
| 77 | Heart | `:225,117-125` | Saves or un-saves | `POST /b2b/:id/save` | Flips at once; reverts with an alert on failure | Not live |
| 78 | Share | `:228,127-130` | System share sheet with name, address, phone, map link | — | — | Code only |
| 79 | Call | `:264,132-141` | Dials; if two numbers, asks which | `tel:` | "No phone number" alert if none | Code only |
| 80 | WhatsApp | `:265,143-156` | Opens WhatsApp with a greeting; adds 91 to a 10-digit number; falls back to wa.me | `whatsapp://` | "No WhatsApp number" alert if none | Code only |
| 81 | Chat | `:266` | Opens the chat window | `GET /b2b/:id/chat` | Messages listed | Works (local); Issue H2 |
| 82 | Address row (Overview tab) | `:320,158-163` | Opens maps at the saved link, the coordinates, or a name search | — | "Could not open maps" on failure | Code only |
| 83 | "Request Quote" (buyers) | `:272` | Opens the quote form | — | `B2BRequestQuote` | Code only |
| 84 | "Manage this business" (owner) | `:270` | Opens the dashboard | — | `B2BDashboard` | Code only |
| 85 | Tabs: Overview / Products & Services / Reviews / Photos | `:282` | Switches the section | — | — | Code only |
| 86 | Email row | `:319` | Opens the mail app | `mailto:` | — | Code only |
| 87 | Brochure row | `:321` | Opens the brochure file | Opens the public file URL | "Could not open the brochure" on failure | Code only; Issue H7 |
| 88 | "+" on an item | (`ItemRow onAdd`) | Opens the quote form with that item | — | `B2BRequestQuote { item }` | Code only |
| 89 | "View all N" | `:345` | The business's full catalogue | — | `B2BItems { businessId }` | Not live |
| 90 | "Request Quote" (empty catalogue) | `:338` | Opens the quote form | — | `B2BRequestQuote` | Code only |
| 91 | "Write a review" / "Edit your review" | `:359,180-184` | Opens the review box, pre-filled when editing | — | Modal | Code only |
| 92 | Stars 1–5 | `:419` | Sets the rating | — | — | Code only |
| 93 | Comment field | `:426` | Optional text | — | — | Code only |
| 94 | "Submit Review" | `:433,186-197` | Saves the review, reloads the profile | `POST /b2b/:id/reviews { rating, comment }` | Modal closes; server's reason shown on refusal ("after contacting it…") | Works (local) P26–P28; Not live |
| 95 | Close (review box) | `:415` | Closes without saving | — | — | Code only |
| 96 | A photo | `:389` | Opens it full screen | — | — | Code only |
| 97 | Tap the full-screen photo | `:401` | Closes it | — | — | Code only |
| 98 | Chat: message field | `:467` | Text to send | — | — | Code only |
| 99 | Chat: Send | `:468,168-178` | Sends the message | `POST /b2b/:id/chat { text }` | Message appended; "Message not sent" on failure. No guard against a double tap (L4). The owner is not told (H2) | Works (local); Issue H2, L4 |
| 100 | Chat: back arrow | `:442` | Closes the chat | — | — | Code only |

### Request a quote (`B2BRequestQuoteScreen.tsx`)

| # | Control | File:line | What it does | Validation | Status |
|---|---|---|---|---|---|
| 101 | Back | `:138` | Back, discarding the form | — | Code only |
| 102 | Type: Product / Service / Bulk Requirement | `:165,61-65` | Sets the request type; clears the chosen item | — | Code only |
| 103 | Item picker | `:174` | The business's items of that type, plus "Other (type below)" | Required unless typing | Code only |
| 104 | Item text field | `:179` | Shown for Bulk, "Other", or a business with nothing listed | Required (`:93-96`) | Code only |
| 105 | Quantity | `:190` | Digits and dot only | Required, greater than 0 (`:97-101`) | Code only |
| 106 | Unit picker | `:196` | Pieces, Boxes, Kg, Meters, Litres, Units, Sets, Hours, Days, Months | Defaults to Pieces | Code only |
| 107 | Expected delivery date | `:200` | Opens the calendar; past months are disabled | Required (`:102-105`) | Code only |
| 108 | Calendar: previous / next month, a day | `B2BDatePicker.tsx:37,41,61` | Picks the date | — | Code only |
| 109 | Budget range | `:208` | Six ranges including "Not sure yet" | Optional | Code only |
| 110 | Additional requirements | `:213` | Free text | Optional | Code only |
| 111 | "Tap to upload file" | `:231,74-91` | Picks a PDF, image or Word file | Under 10 MB, checked in the app only | Code only; Issue H7 |
| 112 | Remove attachment (X) | `:226` | Clears the chosen file | — | Code only |
| 113 | "Send Request" | `:242,93-131` | Uploads the file if any, then sends | `POST /b2b/:id/quote`. Alert "Request sent", then back. Server's message on failure. Button shows a spinner while sending | Works (local) P07 |

### My B2B (`MyB2BScreen.tsx`) — buyer

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 114 | Back | `:51` | To B2B Home | — | `B2BMain` | Code only |
| 115 | Counter: My Enquiries | `:62` | Requests waiting for a quote | Count from `GET /b2b/my-summary` | `B2BEnquiries { status:'Pending' }` | Not live (shows 0) |
| 116 | Counter: My Quotes | `:62` | Requests with a quote | Same | `B2BEnquiries { status:'Quote Received' }` | Not live |
| 117 | Counter: My Orders | `:62` | Confirmed requests | Same | `B2BEnquiries { status:'Confirmed' }` | Not live; Issue M4 |
| 118 | Saved Businesses | `:42` | Saved listings | — | `B2BCollection { mode:'saved' }` | Not live |
| 119 | My Reviews | `:43` | Reviews I wrote | — | `B2BCollection { mode:'myReviews' }` | Not live |
| 120 | Recent Businesses | `:44` | Listings I opened (kept on the phone) | Phone storage | `B2BCollection { mode:'recent' }` | Code only |
| 121 | "View All" (Recent Enquiries) | `:89` | All my requests | — | `B2BEnquiries { mode:'buyer' }` | Not live |
| 122 | A recent request | `:102` | Opens it | — | `B2BEnquiryDetail { quote, mode:'buyer' }` | Issue M5 |
| 123 | "Find businesses" (empty state) | `:98` | Opens the business list | — | `B2BBusinessList` | Code only |
| 124 | Pull to refresh | `:55` | Reloads the summary | `GET /b2b/my-summary` | — | Not live |

### Requests list (`B2BEnquiriesScreen.tsx`) — buyer or owner

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 125 | Back | `:51` | Back | — | — | Code only |
| 126 | Chips: All / Pending / Quote Received / Confirmed / Declined | `:55` | Filters the loaded list | None (local filter) | — | Code only |
| 127 | A request row | `:76` | Opens it | — | `B2BEnquiryDetail { quote, mode }` | Issue M5 |
| 128 | Pull to refresh | `:67` | Reloads | Buyer: `GET /b2b/my-enquiries`. Owner: `GET /b2b/my-quotes` | — | Buyer: Not live. Owner: Works (local) |

### Request detail (`B2BEnquiryDetailScreen.tsx`)

| # | Role | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|---|
| 129 | Both | Back | `:93` | Back | — | — | Code only |
| 130 | Buyer | "View business" | `:109` | Opens the listing | — | `B2BProfile` | Code only |
| 131 | Owner | "Call buyer" | `:112` | Dials the buyer | `tel:` | Shown only if the buyer has a phone | Code only |
| 132 | Both | "Open attached file" | `:128` | Opens the attachment | Opens the public file URL | "Could not open the file" on failure | Code only; Issue H7 |
| 133 | Owner | "Your price (₹)" | `:156` | Digits and dot only | — | — | Code only |
| 134 | Owner | "Note to the buyer" | `:160` | Free text | — | — | Code only |
| 135 | Owner | "Send Quote" / "Update Quote" | `:167,44-59` | Sends or revises the quote | `PUT /b2b/quotes/:id/reply { quotedPrice, ownerReply }`; needs a price or a note | "Quote sent"; status becomes Quote Received; buyer notified | Works (local); Not live |
| 136 | Owner | "Decline Request" | `:168,61-84` | Confirms, then declines | `PUT /b2b/quotes/:id/status { status:'Rejected' }` | Buyer notified | Works (local); Not live |
| 137 | Buyer | "Confirm Quote" | `:175` | Confirms after a warning that it cannot be changed | `PUT …/status { status:'Confirmed' }` | Owner notified; final | Works (local) P17, P20; Not live; Issue M4 |
| 138 | Buyer | "Decline" | `:176` | Confirms, then declines the quote | `PUT …/status { status:'Rejected' }` | Owner notified | Works (local); Not live |
| — | Buyer | (No control) Withdraw a pending request | `:180-183` | Only a waiting message is shown | — | — | Issue M12 |

### Saved / Recent / Reviews (`B2BCollectionScreen.tsx`)

| # | Mode | Control | File:line | What it does | Request | Status |
|---|---|---|---|---|---|---|
| 139 | All | Back | `:73` | Back | — | Code only |
| 140 | Saved, Recent | A business card | `:133` | Opens the profile | — | Code only |
| 141 | Saved | Heart | `:136` | Un-saves and removes the card | `POST /b2b/:id/save { saved:false }` | Not live |
| 142 | My reviews, Received | A review | `:89` | Opens the business | — | Code only |
| 143 | My reviews | Delete (bin) | `:107,50-66` | Asks, then deletes my review | `DELETE /b2b/reviews/:id` | Works (local); Not live |
| 144 | All | Pull to refresh | `:68` | Reloads | `GET /b2b/saved` \| `/my-reviews` \| `/received-reviews` | Not live |

### Business dashboard (`B2BDashboardScreen.tsx`) — owner

| # | Control | File:line | What it does | Result | Status |
|---|---|---|---|---|---|
| 145 | Back | `:69` | To B2B Home | `B2BMain` | Code only |
| 146 | Business name row | `:87` | Opens my listings | `MyB2BBusinesses` | Code only |
| 147 | Period picker: 7 / 30 / 90 days / 12 months | `:105-107` | Reloads the counters for the period | `GET /b2b/owner-summary?days=` | Works (local); on production built from older lists |
| 148 | Counter: Enquiries | `:48` | All requests received | `B2BEnquiries { mode:'owner' }` | Code only |
| 149 | Counter: New Quotes | `:49` | Requests waiting for my answer | `B2BEnquiries { status:'Pending' }` | Code only |
| 150 | Counter: Orders | `:50` | Confirmed requests | `B2BEnquiries { status:'Confirmed' }` | Issue M4 |
| 151 | Counter: Products | `:51` | My items | `B2BManageItems` | Not live (shows 0) |
| 152 | Counter: Reviews | `:52` | Reviews received | `B2BCollection { mode:'receivedReviews' }` | Not live |
| 153 | Counter: Leads | `:53` | Not tappable. The number is profile views | — | Issue M11 |
| 154 | Add Product/Service | `:57` | New item form | `B2BItemForm` | Not live |
| 155 | Manage Products | `:58` | My items | `B2BManageItems` | Not live |
| 156 | View Enquiries | `:59` | Requests received | `B2BEnquiries { mode:'owner' }` | Code only |
| 157 | Manage Orders | `:60` | Confirmed requests | `B2BEnquiries { status:'Confirmed' }` | Issue M4 |
| 158 | Update Profile | `:61` | My listings | `MyB2BBusinesses` | Code only |
| 159 | View Reviews | `:62` | Reviews received | `B2BCollection` | Not live |
| 160 | Chats | `:63` | Buyers' chat threads | `MyB2BChats` | Code only |
| 161 | Add Business | `:64` | New-listing form | `EditB2BBusiness` | Code only |
| 162 | "List your business" (no listing yet) | `:82` | New-listing form | `EditB2BBusiness` | Code only |
| 163 | "View All" (Recent Enquiries) | `:148` | Requests received | `B2BEnquiries` | Code only |
| 164 | A recent request | `:154` | Opens it | `B2BEnquiryDetail { mode:'owner' }` | Issue M5 |
| 165 | Pull to refresh | `:73` | Reloads | — | Code only |

### Manage products (`B2BManageItemsScreen.tsx`) — owner

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 166 | Back | `:64` | Back | — | — | Code only |
| 167 | "Add" | `:64` | New item | — | `B2BItemForm` | Code only |
| 168 | Chips: All (n) / Products / Services | `:67-69` | Filters the loaded list | None | — | Code only |
| 169 | An item | `:94` | Opens it for editing | — | `B2BItemForm { item }` | Code only |
| 170 | Visible switch | `:31-40` | Shows or hides the item to buyers | `PUT /b2b/items/:id { active }` | Flips; "Could not update" on failure | Works (local); Not live |
| 171 | Delete (bin) | `:99,42-58` | Asks "This cannot be undone", then deletes | `DELETE /b2b/items/:id` | Row removed | Works (local); Not live |
| 172 | "Add Product / Service" (empty state) | `:86` | New item | — | `B2BItemForm` | Code only |
| 173 | Pull to refresh | `:80` | Reloads | `GET /b2b/my-items` | — | Not live |

### Item form (`B2BItemFormScreen.tsx`) — owner

| # | Control | File:line | What it does | Validation | Status |
|---|---|---|---|---|---|
| 174 | Back | `:105` | Back, discarding | — | Code only |
| 175 | Business picker | `:110-115` | Which listing the item belongs to (new items) | Required: "Please choose a business." | Code only |
| 176 | Product / Service switch | `:124` | Type; clears the unit | — | Code only |
| 177 | Name | `:132` | — | Required: "Please enter a name." | Code only |
| 178 | Short description | `:135` | — | Optional | Code only |
| 179 | Price (₹) | `:140` | Digits and dot; blank means "on request" | Optional | Code only |
| 180 | Per (unit) | `:144` | Different lists for products and services | Optional | Code only |
| 181 | Minimum order | `:152` | Digits and dot | Optional | Code only |
| 182 | Order unit | `:156` | Free text | Optional | Code only |
| 183 | Tag | `:162` | Up to 30 characters | Optional | Code only |
| 184 | Photo | `:167` | Picks one image | Optional | Code only |
| 185 | Remove photo | `:180` | Clears it | — | Code only |
| 186 | "Add to Listing" / "Save Changes" | `:195,52-86` | Uploads the photo, then saves and goes back | `POST /b2b/:id/items` or `PUT /b2b/items/:id` | Works (local); Not live |
| 187 | "List your business" (no listing) | `:95` | New-listing form | — | Code only |

### My listings (`MyB2BBusinessesScreen.tsx`) — owner

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 188 | Back | `:111` | Back | — | — | Code only |
| 189 | "+" / Add (header) | `:121` | New-listing form | — | `EditB2BBusiness` | Code only |
| 190 | Retry (load failed) | `:150` | Reloads | `GET /b2b/my-businesses` | — | Works (local) |
| 191 | Filter: All / Verified / Pending | `:196,214,232` | Filters the loaded list; each shows its count | None | — | Code only |
| 192 | "Add" (empty state) | `:270` | New-listing form | — | `EditB2BBusiness` | Code only |
| 193 | "Edit Details" | `:381-382` | Opens the form with this listing | — | `EditB2BBusiness { business }` | Code only |
| 194 | "View Leads" | `:392` | Opens requests for **all** my listings, not this one | — | `MyB2BQuotes` | Issue M11 |
| 195 | Delete | `:401,71-91` | Asks, then deletes the listing | `DELETE /b2b/:id` | "Deleted". Also removes its requests, orders, chats and reviews without saying so | Works (local) P30; Issue H4 |
| 196 | Pull to refresh | `:138-140` | Reloads | `GET /b2b/my-businesses` | — | Works (local) |

### List / edit a business (`EditB2BBusinessScreen.tsx`) — owner

| # | Control | File:line | What it does | Validation | Status |
|---|---|---|---|---|---|
| 197 | Back | `:325` | Back, discarding | — | Code only |
| 198 | Business name | `:337-339` | — | Required | Code only |
| 199 | Category dropdown | `:345` | Opens the list: admin's categories, categories other owners typed, and "Other" | Required | Code only |
| 200 | A category option | `:360` | Chooses it | — | Code only |
| 201 | "Other" | `:370` | Shows a text field for a new category | — | Code only |
| 202 | Custom category field | `:386-388` | Free text; becomes a live category once the listing is approved | Required when "Other" | Code only |
| 203 | "Use current location" | `:396,100-143` | Asks for location permission, reads the position, fills the address and coordinates | Alerts when permission is denied or the address cannot be found | Code only |
| 204 | Location field | `:416-418` | Address; typing clears the saved coordinates | Required | Code only |
| 205 | Email | `:426-429` | — | Optional; must look like an email | Code only |
| 206 | Mobile number | `:435-439` | Digits, 10 at most | Optional; exactly 10 if given | Code only |
| 207 | Alternative number | `:445-449` | Same | Same | Code only |
| 208 | Description | `:455-458` | Free text | Optional | Code only |
| 209 | Logo | `B2BProfileFields.tsx:121` | Picks one image | Optional | Code only |
| 210 | Cover photo | `B2BProfileFields.tsx:122` | Picks one image | Optional | Code only |
| 211 | Remove logo / cover | `B2BProfileFields.tsx:95` | Clears it | — | Code only |
| 212 | Business type | `B2BProfileFields.tsx:126` | Manufacturer, Supplier, Wholesaler, Retailer, Service Provider, or none | Optional | Code only |
| 213 | Sub-category | `B2BProfileFields.tsx:130-138` | Sub-categories of the chosen category | Optional | Not live |
| 214 | WhatsApp number | `B2BProfileFields.tsx:146-150` | Digits and +, 15 at most | Optional; at least 10 digits if given | Code only |
| 215 | Opens at / Closes at | `B2BProfileFields.tsx:157,161` | Time lists | Both or neither | Code only |
| 216 | Tags | `B2BProfileFields.tsx:166` | Comma-separated | Optional | Code only |
| 217 | Key highlights | `B2BProfileFields.tsx:170` | Comma-separated | Optional | Code only |
| 218 | "Add a product or service" (new listing) | `B2BItemDrafts.tsx:117` | Opens the item box | — | Code only |
| 219 | A drafted item | `B2BItemDrafts.tsx:103` | Reopens it | — | Code only |
| 220 | Remove a drafted item | `B2BItemDrafts.tsx:109` | Removes it from the form | — | Code only |
| 221 | Item box: type, name, description, price, unit, minimum order, order unit, tag, photo, remove photo | `B2BItemDrafts.tsx:137-183` | Same fields as the item form | Name required | Code only |
| 222 | Item box: Done | `B2BItemDrafts.tsx:191` | Adds the item to the form (saved with the listing) | — | Code only |
| 223 | Item box: Close | `B2BItemDrafts.tsx:129` | Closes without adding | — | Code only |
| 224 | "Manage products & services" (editing) | `:473` | Opens my items | `B2BManageItems` | Code only |
| 225 | "Upload Images" | `:499,179-198` | Picks photos, 5 at most | Alerts at the limit | Code only |
| 226 | Remove a photo | `:492` | Removes it | — | Code only |
| 227 | "Upload Brochure" | `:521,205-218` | Picks a PDF or image; no size limit | — | Code only; Issue H7 |
| 228 | Remove brochure | `:516` | Clears it | — | Code only |
| 229 | Submit / Update | `:530,220-320` | Names the first problem in an alert. Otherwise uploads files, then saves | New: `POST /b2b`, then one `POST /b2b/:id/items` per drafted item; "submitted… live once verified". Edit: `PUT /b2b/:id`; "Business updated". Any item that failed is named | Works (local) for the listing; item saving Not live |

### Chats (`MyB2BChatsScreen.tsx`, `B2BChatRoomScreen.tsx`) — owner

| # | Screen | Control | File:line | What it does | Request | Status |
|---|---|---|---|---|---|---|
| 230 | Chats | Back | `MyB2BChatsScreen.tsx:52` | Back | — | Code only |
| 231 | Chats | Retry (load failed) | `:59` | Reloads | `GET /b2b/my-chats` | Works (local) |
| 232 | Chats | A thread | `:74` | Opens the conversation | — | Code only |
| 233 | Chat room | Back | `B2BChatRoomScreen.tsx:74` | Back | — | Code only |
| 234 | Chat room | Retry (load failed) | `:107` | Reloads | `GET /b2b/:id/chat/:customerId` | Works (local) P09 |
| 235 | Chat room | Reply field | `:125-127` | Text | — | Code only |
| 236 | Chat room | Send | `:132,43-57` | Sends; guarded against a double tap | `POST /b2b/:id/chat/:customerId { text }` | Works (local); Issue H2, H3 |
| 237 | Chat room | "Go Back" (opened without a thread) | `:63` | Back | — | Code only |

### Shared pieces

| # | Component | Control | File:line | What it does | Status |
|---|---|---|---|---|---|
| 238 | `B2BSelect` | The field | `B2BSelect.tsx:21` | Opens a bottom sheet of options | Code only |
| 239 | `B2BSelect` | An option | `:35` | Chooses it and closes | Code only |
| 240 | `B2BSelect` | Tap outside | `:28` | Closes | Code only |
| 241 | `SearchField` | Clear (X) | `b2bUi.tsx:144` | Empties the field | Code only |

## Admin panel — role: Admin with the B2B page (`routes/b2b.tsx`, `components/admin/B2BMarketplaceTabs.tsx`)

### Businesses tab

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 242 | Tab: Businesses | `b2b.tsx:484` | Shows the listings table | `GET /b2b?includeUnverified=true` | — | Works (local) |
| 243 | "New Business" | `b2b.tsx:460` | Opens the create dialog | — | Dialog with defaults: approved, rating 5 | Issue M7 |
| 244 | View (eye) on a row | `:192` | Opens the details dialog | — | — | Code only |
| 245 | Edit (pencil) | `:199` | Opens the edit dialog with the row | — | — | Code only |
| 246 | Delete (bin) | `:206` | Browser confirm, then deletes | `DELETE /b2b/:id` | "Business deleted". No message on failure. Cascades (H4) | Works (local); Issue H4, M6 |
| 247 | Form: Business Name | `:220` | — | — | Required by the button | Code only |
| 248 | Form: Category select | `:238` | Admin's categories and names already in use, or "custom" | — | Required by the server only | Issue M6 |
| 249 | Form: custom category field | `:254` | Free text | — | — | Code only |
| 250 | Form: Location | `:262` | — | — | Required by the server only | Issue M6 |
| 251 | Form: Email, Phone, Alternative Phone, WhatsApp | `:263-266` | — | — | No format checks | Code only |
| 252 | Form: Sub-category | `:272` | Sub-categories of the chosen category | — | — | Not live |
| 253 | Form: Business Type | `:287` | Five types or none | — | — | Code only |
| 254 | Form: Opens At / Closes At | `:293-294` | Time inputs | — | — | Code only |
| 255 | Form: Tags, Key Highlights | `:299,307` | Comma-separated | — | — | Code only |
| 256 | Form: Logo, Cover upload | `:318-326` | Uploads to storage | Storage upload | "Failed to upload …" on error | Code only |
| 257 | Form: Remove logo / cover | `:336` | Clears it | — | — | Code only |
| 258 | Form: Sponsored | `:343` | Standard or Sponsored | — | — | Code only |
| 259 | Form: Description | `:354` | — | — | — | Code only |
| 260 | Form: Images upload | `:365-375` | Uploads several | Storage upload | "Failed to upload images" | Code only |
| 261 | Form: Download an image | `:392` | Saves it to the computer | — | — | Code only |
| 262 | Form: Remove an image | `:400` | Removes it from the list | — | — | Code only |
| 263 | Form: Brochure upload | `:417-425` | Uploads a PDF or image | Storage upload | "Failed to upload brochure" | Code only |
| 264 | Form: Remove brochure | `:440` | Clears it | — | — | Code only |
| 265 | Create dialog: Cancel | `:466` | Closes | — | — | Code only |
| 266 | Create dialog: "Create Business" | `:467` | Creates the listing | `POST /b2b` | "Business created". Enabled with only a name; a refusal shows nothing | Works (local); Issue M6 |
| 267 | Edit dialog: Cancel | `:510` | Closes | — | — | Code only |
| 268 | Edit dialog: "Save Changes" | `:511` | Saves | `PUT /b2b/:id` with the whole row | "Business updated". No message on failure | Works (local); Issue M6 |
| 269 | Details: an image | `:544` | Opens the preview | — | — | Code only |
| 270 | Details: download an image | `:557` | Saves it | — | — | Code only |
| 271 | Details: brochure link | `:617` | Opens the file in a new tab | — | — | Code only |
| 272 | Details: Close Details | `:631` | Closes | — | — | Code only |
| 273 | Details: Verify / Unverify | `:637,644` | Opens the confirm dialog | — | — | Code only |
| 274 | Confirm: Cancel | `:667` | Closes | — | — | Code only |
| 275 | Confirm: Confirm | `:670,131-134` | Flips approval | `PUT /b2b/:id { isVerified }` | "Business verified successfully" / "unverified". On first approval the owner is emailed. No in-app notification or push to the owner | Works (local); Issue M6 |
| 276 | Preview: Download | `:692` | Saves the image | — | — | Code only |

### Sub-categories tab

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 277 | Tab: Sub-categories | `b2b.tsx:485` | Shows the table | `GET /b2b/subcategories` | — | Not live |
| 278 | "New sub-category" | `B2BMarketplaceTabs.tsx:88` | Opens the dialog (disabled when there are no B2B categories) | — | — | Code only |
| 279 | Active switch | `:69` | Shows or hides the sub-category | `PUT /b2b/subcategories/:id { active }` | — | Works (local); Not live |
| 280 | Edit (pencil) | `:75` | Opens the dialog | — | — | Code only |
| 281 | Delete (bin) | `:76` | Browser confirm, then deletes | `DELETE /b2b/subcategories/:id` | "Sub-category deleted" | Works (local); Not live |
| 282 | Dialog: Category | `:113` | Parent category | — | Required | Code only |
| 283 | Dialog: Name | `:119` | — | — | Required | Code only |
| 284 | Dialog: Icon name, Order | `:121-122` | — | — | — | Code only |
| 285 | Dialog: Cancel | `:127` | Closes | — | — | Code only |
| 286 | Dialog: Save | `:128` | Creates or updates. A rename moves listings and items to the new name | `POST` or `PUT /b2b/subcategories` | "Sub-category saved"; server message on error | Works (local); Not live |

### Products & Services tab

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 287 | Tab: Products & Services | `b2b.tsx:486` | Shows every item | `GET /b2b/admin/items` | — | Not live |
| 288 | "New item" | `:202` | Opens the dialog | — | — | Code only |
| 289 | Visible switch | `:184` | Shows or hides the item | `PUT /b2b/items/:id { active }` | "Failed to update item" on error | Works (local); Not live |
| 290 | Edit (pencil) | `:189` | Opens the dialog | — | — | Code only |
| 291 | Delete (bin) | `:190` | Browser confirm, then deletes | `DELETE /b2b/items/:id` | "Item deleted" | Works (local); Not live |
| 292 | Dialog: Business, Type, Name, Short description, Price, Per, Minimum order quantity, MOQ unit, Tag | `:228-255` | Item fields | — | Business and Name required | Code only |
| 293 | Dialog: Photo upload | `:262-270` | Uploads one image | Storage upload | "Failed to upload photo" | Code only |
| 294 | Dialog: Remove photo | `:280` | Clears it | — | — | Code only |
| 295 | Dialog: Cancel | `:287` | Closes | — | — | Code only |
| 296 | Dialog: Save | `:288` | Creates or updates | `POST /b2b/:id/items` or `PUT /b2b/items/:id` | "Item saved"; server message on error | Works (local); Not live |

### Quote Requests and Reviews tabs

| # | Control | File:line | What it does | Request | Result | Status |
|---|---|---|---|---|---|---|
| 297 | Tab: Quote Requests | `b2b.tsx:487` | Latest 500 requests | `GET /b2b/admin/quotes` | — | Not live |
| 298 | A request row | `:328` | Opens a read-only dialog with every field | — | — | Code only |
| 299 | Dialog: attachment link | `:343` | Opens the file in a new tab | — | — | Code only |
| 300 | Dialog: Close | `:351` | Closes. There is no reply, decline or close action for admins | — | — | Issue M8 |
| 301 | Tab: Reviews | `b2b.tsx:488` | Latest 500 reviews | `GET /b2b/admin/reviews` | — | Not live |
| 302 | Delete a review (bin) | `:386` | Browser confirm, then deletes; the business rating is recalculated | `DELETE /b2b/reviews/:id` | "Review deleted" | Works (local); Not live |

### B2B categories (admin Catalog, `routes/catalog.tsx`)

B2B's top-level categories are ordinary services under the "B2B" category in admin's Catalog. They are created, renamed, given a picture and switched on or off with the same controls as any other service, so they are not repeated here. What is specific to B2B:

| # | Action | What happens for B2B | Evidence | Status |
|---|---|---|---|---|
| 303 | Rename a B2B category | Every listing and item filed under the old name is moved to the new one | `backend/src/routes/categories.ts:79-87`, `lib/b2b.ts:125-136` | Works (local) |
| 304 | Switch a B2B category off | It and its sub-categories disappear from the apps; listings keep their text and are not shown as an owner-typed category | `b2bMarketplace.ts:54-65` | Works (local); Not live |

## Totals

| Area | Controls |
|---|---|
| Customer app (buyer and owner), including entry points and shared pieces | 241 |
| Admin panel | 63 |
| **Total actionable controls documented** | **304** |

Rows that group several fields of one form (for example row 221, row 251, row 292) count as one row each; counted field by field the total is higher.
