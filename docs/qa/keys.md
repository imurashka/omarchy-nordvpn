# Keys, the cursor and focus

The panel is driven by the keyboard. The **cursor** is the highlight on one item of one **area**: the buttons under the map (`main`), the tabs (`tabs`), or the content of the tab (`content`); setup and sign-in are areas of their own. The **focus** is where typed text goes: the search field on the Favorites and Locations tabs and while searching, the panel itself on Specialty and Settings. The mouse moves the cursor too. The key logic is in `Cursor.js`; the keys reach it from `Panel.qml` (the panel) and `SearchBox.qml` (the search field).

Every case runs in the sandbox with QtTest pressing keys, unless it says `bar`. The `bar` cases check what only the real layer-shell window shows: that the keys reach the panel at all, and real hover.

## Opening and closing

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-01 | 1 | sandbox, bar | State `connected`, favorites saved; open the panel | The Favorites tab shows. The cursor is on `Reconnect`. The search field has the focus (its caret blinks) |
| KEY-02 | 1 | sandbox | No favorites and no recent places; open | The Locations tab shows; the cursor on the first button |
| KEY-03 | 1 | sandbox, bar | KEY-01, then `Enter` | Presses `Reconnect` |
| KEY-04 | 1 | sandbox | State `off`, open, `Enter` | Presses `Quick connect` |
| KEY-05 | 1 | sandbox | State `paused`, open, `Enter` | Presses `Resume now` |
| KEY-06 | 2 | sandbox | State `connecting`, open, `Enter` | Presses `Cancel` |
| KEY-07 | 1 | sandbox, bar | KEY-01, then type `ger` | The text goes to the search field; the tabs hide; Germany is listed; the cursor moves to the first result |
| KEY-08 | 1 | sandbox | Open, then `Esc` | The panel closes |
| KEY-09 | 2 | sandbox | Search `ger`, open Germany's cities, close the panel, open it | The search is empty, no country is open, the list is at its top, the cursor on the first button |
| KEY-10 | 2 | bar | Open the panel, press `Tab`, then `Shift+Tab` | `Tab` moves to the next panel on the bar; `Shift+Tab` to the previous one |
| KEY-11 | 2 | sandbox | Open on the Specialty tab (`openView specialty`) | The panel has the focus (not the search field); `j` moves the cursor, it does not type |

## The buttons under the map (`main`)

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-20 | 1 | sandbox | State `connected`, cursor on `Reconnect`; `→`, `→`, `→` | The cursor walks to `Pause`, then `Disconnect`, and stays on `Disconnect` |
| KEY-21 | 1 | sandbox | Cursor on `Disconnect`; `←`, `←`, `←` | Back to `Pause`, then `Reconnect`, and stays there |
| KEY-22 | 2 | sandbox | On the Specialty tab, cursor on the buttons; `l` and `h` | Walk the buttons as `→` and `←` |
| KEY-23 | 1 | sandbox | Cursor on `Pause`; `Enter` | The lengths open; the cursor is on the lit length |
| KEY-24 | 1 | sandbox | KEY-23, then `→` and `Enter` | The next length is pressed: `nordvpn pause <length>` runs |
| KEY-25 | 1 | sandbox | KEY-23, then `Esc` | The lengths close; the panel stays open; the cursor is on a button of the state |
| KEY-26 | 2 | sandbox | KEY-23, then `↓` | The cursor goes to the tabs; the lengths stay open |
| KEY-27 | 1 | sandbox | Cursor on the buttons; `↓` | The cursor goes to the tabs, on the tab on show |
| KEY-28 | 2 | sandbox | Cursor on the buttons; `↑` | The cursor stays on the buttons (they are the first area); the page scrolls to its top |
| KEY-29 | 2 | sandbox | Cursor on `Disconnect` (index 2); the state turns to `off` under it | The cursor is on `Quick connect`, the only button |
| KEY-30 | 3 | sandbox | Cursor on the buttons; `Space` | Presses the button, as `Enter` does (on the Specialty and Settings tabs; in the search field `Space` types a space) |

## The tabs (`tabs`)

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-40 | 1 | sandbox | Cursor on the tabs (Favorites); `→` three times | Favorites, Locations, Specialty, Settings in turn, each shown as the cursor reaches it; stops on Settings |
| KEY-41 | 1 | sandbox | Cursor on the tabs (Settings); `←` three times | Back to Favorites; stops there |
| KEY-42 | 1 | sandbox | Cursor on a tab; `↓` | The cursor goes to the first item of the content (the first selectable row, the first card, the first switch) |
| KEY-43 | 1 | sandbox | Cursor on a tab; `↑` | The cursor goes to the buttons, on the one it was on before |
| KEY-44 | 2 | sandbox | Cursor on a tab; `Enter` | Nothing happens (the tab is already shown) |
| KEY-45 | 2 | sandbox | Walk from Specialty to Locations with `←` | The focus moves to the search field, so typing searches |
| KEY-46 | 2 | sandbox | Walk from Locations to Specialty with `→` | The focus leaves the search field; `j` and `k` move the cursor |

## The content: lists (Favorites, Locations, a search)

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-60 | 1 | sandbox | Locations tab, cursor on the tabs; `↓` | The cursor on `Fastest server`, the first row; the `N countries` header is skipped |
| KEY-61 | 1 | sandbox | Cursor on a row; `↓` and `↑` | Next and previous row; headers are skipped; the list scrolls to keep the row in sight |
| KEY-62 | 1 | sandbox | Cursor on the first row; `↑` | The cursor goes to the tabs |
| KEY-63 | 2 | sandbox | Cursor on the last row; `↓` | The cursor stays |
| KEY-64 | 1 | sandbox | Cursor on Germany (it has cities); `→` | Germany's cities open under it; the cursor stays on Germany; the list does not jump |
| KEY-65 | 1 | sandbox | KEY-64, then `↓` | The cursor on Germany's first city |
| KEY-66 | 1 | sandbox | Cursor on a city of an open country; `←` | The cities close; the cursor is on the country |
| KEY-67 | 1 | sandbox | Cursor on an open country; `←` | The cities close; the cursor stays |
| KEY-68 | 2 | sandbox | Cursor on a country with one city (no chevron); `→` | Nothing happens |
| KEY-69 | 2 | sandbox | Germany open; move to France; `→` | France opens and Germany closes (one country open at a time) |
| KEY-70 | 1 | sandbox | Cursor on Germany; `Enter` | Connects to Germany |
| KEY-71 | 1 | sandbox | Cursor on the row of the connection (accent title); `Enter` | Disconnects |
| KEY-72 | 1 | sandbox | Favorites tab, cursor on a favorite; `Ctrl+S` | The star goes; the row moves out of the favorites (to Recent if it is a recent place) |
| KEY-73 | 1 | sandbox | Locations tab, cursor on Sweden (no star); `Ctrl+S` | Sweden gets a star; the cursor and the scroll stay on Sweden |
| KEY-74 | 1 | sandbox | Favorites tab, cursor on a favorite; `Delete` | The favorite is unstarred |
| KEY-75 | 1 | sandbox | Favorites tab, cursor on a recent place; `Delete` | The place leaves Recent; it stays in the catalog |
| KEY-76 | 2 | sandbox | Favorites tab, a country open, cursor on one of its cities; `Delete` | Nothing happens (a city under a country is not a favorite or recent place) |
| KEY-77 | 2 | sandbox | Locations tab, cursor on a starred country; `Delete` | Nothing happens (Delete works on the Favorites tab only) |
| KEY-78 | 2 | sandbox | After KEY-72, KEY-74 or KEY-75 | The cursor is on a real row near where it was (the next row, or the one before when it was the last); the list does not jump to the top |
| KEY-79 | 2 | sandbox | Favorites tab: delete every favorite and recent place with `Delete` | The tab says it is empty and how to fill it; the cursor goes to the tabs or the buttons, not nowhere |
| KEY-80 | 2 | sandbox | Cursor in the list; `/` | The focus goes to the search field (the panel has the focus only on Specialty and Settings, so this matters there) |
| KEY-81 | 2 | sandbox | Favorites or Locations tab with the focus in the search field; press `j`, `1`, `f`, `x`, `d`, `c` | Each types into the search field; none moves the cursor, switches the tab, stars, removes, disconnects or connects |

## The search field

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-90 | 1 | sandbox | Type `pol` | Poland is the first row and has the cursor |
| KEY-91 | 1 | sandbox | KEY-90, then `Enter` | Connects to Poland |
| KEY-92 | 1 | sandbox | KEY-90, then `↓` twice and `Enter` | Connects to the third row |
| KEY-93 | 1 | sandbox | KEY-90, then `↑` | The cursor goes to the buttons under the map (a search hides the tabs) |
| KEY-94 | 2 | sandbox | KEY-93, then `Enter` | Presses that button; the search stays |
| KEY-95 | 1 | sandbox | Type `ger` (the caret at the end), cursor on Germany; `→` | Germany's cities open; the caret stays at the end |
| KEY-96 | 2 | sandbox | Type `germ`; `←`, `←`; type `x`; then `→` in the middle of the text | `←` moves the caret (no country is open, so there is nothing to close): the text reads `gexrm`. `→` in the middle moves the caret too. Only `→` with the caret at the end opens a country, and `←` on an open country or one of its cities closes it |
| KEY-97 | 1 | sandbox | Type `ger`; `Esc` | The query clears; the tabs come back; the panel stays open |
| KEY-98 | 1 | sandbox | KEY-97, then `Esc` again | The panel closes |
| KEY-99 | 2 | sandbox | Query `ger`; Pause lengths open; `Esc` | The lengths close first; the query stays |
| KEY-100 | 2 | sandbox | Query `ger`, cursor on Germany; `Ctrl+S` | Germany gets a star |
| KEY-101 | 2 | sandbox | Query `ger`; `Delete` | Deletes the character after the caret; nothing is removed from the favorites |
| KEY-102 | 2 | sandbox | Favorites tab, empty field, cursor on a favorite (reached with `↓`); `Delete` | Unstars it (KEY-74 from the field) |
| KEY-103 | 2 | sandbox | Clear a query with `Esc`, then `Enter` without moving | Nothing happens: `Enter` acts only on what the cursor shows, and no cursor shows. (With a query typed, the first result has the cursor, and `Enter` connects to it: KEY-91) |
| KEY-104 | 2 | sandbox | Type a query that finds nothing (`zzz`) | `No place or server by that name`; `Enter` and `↓` do nothing |
| KEY-105 | 3 | sandbox | Type spaces only | The tabs stay; nothing is searched |

## The content: Specialty and Settings

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-110 | 1 | sandbox | Specialty tab, cursor on the tabs; `j` | The cursor on the first group card |
| KEY-111 | 1 | sandbox | Cursor on a group; `j`, `k` | Next and previous card; the list scrolls to keep it in sight; `k` on the first card goes to the tabs |
| KEY-112 | 1 | sandbox | Cursor on Double VPN; `Enter` | Connects through Double VPN |
| KEY-113 | 2 | sandbox | Cursor on a group; `f` | The group gets a star (and shows on the Favorites tab); `f` again removes it |
| KEY-114 | 1 | sandbox | Settings tab; `j` to Kill Switch; `Enter` | Runs `nordvpn set killswitch on` (or `off`); the switch follows once `nordvpn settings` is read again |
| KEY-115 | 1 | sandbox | Settings tab; walk to Protocol; `h`, `l` | The cursor walks the protocols, starting from the one in use; nothing runs |
| KEY-116 | 1 | sandbox | KEY-115 on OpenVPN TCP; `Enter` | Runs `nordvpn set protocol openvpn_tcp` |
| KEY-117 | 2 | sandbox | Walk off the Protocol card and back | The protocol cursor starts again on the protocol in use |
| KEY-118 | 1 | sandbox | Walk to Account; `Enter` | The sign-out dialog opens |
| KEY-119 | 2 | sandbox | Settings tab, cursor on Account; `j` | The cursor stays on Account (the last card) |
| KEY-120 | 2 | sandbox | Settings tab; `f`, `x`, `Delete` | Nothing happens |
| KEY-121 | 1 | sandbox | Specialty or Settings tab; `1`, `2`, `3`, `4` | Show Favorites, Locations, Specialty, Settings; on 1 and 2 the focus moves to the search field |
| KEY-122 | 2 | sandbox | Specialty or Settings tab; `d` | Disconnects |
| KEY-123 | 2 | sandbox | Specialty or Settings tab; `c` | Connects to the last place used |
| KEY-124 | 3 | sandbox | Specialty or Settings tab; `r` | Reads the state, settings, groups and account again |
| KEY-125 | 2 | sandbox | State `off`; `d` | Nothing visible happens: no red error for disconnecting while not connected |
| KEY-126 | 2 | sandbox | Specialty or Settings tab; `/` and type `ger` | The focus moves to the search field and the text goes there |

## The sign-out dialog

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-130 | 1 | sandbox | Open the dialog (KEY-118) | `Sign out of NordVPN on this computer?` with two buttons, `Cancel` and `Sign out`; the panel behind takes no keys |
| KEY-131 | 1 | sandbox | Dialog open; `Esc` | The dialog closes; the panel stays open; nothing runs |
| KEY-132 | 1 | sandbox | Dialog open; `←` or `→`, then `Enter` on `Cancel` | The dialog closes; nothing runs |
| KEY-133 | 1 | bar | Dialog open; select `Sign out`, `Enter` | A floating terminal runs `nordvpn logout`; the panel turns to the sign-in card within 3 s of the logout |
| KEY-134 | 2 | sandbox | Dialog open; close the panel and open it | The dialog is gone |
| KEY-135 | 1 | sandbox | Open the dialog; `Enter` at once | `Cancel` is selected when the dialog opens, so `Enter` closes it and nothing runs. `Enter` on Account then `Enter` again must never sign out and drop the VPN |

## The mouse

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-140 | 1 | bar | Hover a row, a card, a tab, a button | The cursor moves to it; the keys go on from there (`↓` after hovering a row goes to the next row) |
| KEY-141 | 1 | bar | Click a row, a card, a button | Does what `Enter` on it does |
| KEY-142 | 1 | bar | Click a tab | Shows the tab |
| KEY-143 | 1 | bar | Hover a row without a star | The star shows on hover; a click on it stars the row without connecting |
| KEY-144 | 2 | bar | Click the chevron of a country | The cities open or close; nothing connects |
| KEY-145 | 2 | bar | Scroll the list with the wheel | It scrolls; the cursor does not jump |
| KEY-146 | 2 | bar | A short screen (or a large scale): the panel taller than the screen | The whole page scrolls; the cursor moving to the buttons or the list scrolls the page to them |
| KEY-147 | 2 | bar | Click outside the panel | The panel closes |

## Right-to-left

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-150 | 2 | sandbox | Language `ar`, cursor on the buttons; `←` | The cursor moves to the next button, which is on the left |
| KEY-151 | 2 | sandbox | Language `ar`, cursor on a country; `←` (and `h`) | The cities open (forward is left); `→` closes them |
| KEY-152 | 2 | sandbox | Language `ar`, a query typed, cursor on a country; `←` in the field | The cities open, as KEY-151 |

## The key hints

The line under every tab names its keys. It must be true for the tab on show, and name the keys a user needs first.

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-160 | 2 | sandbox | Favorites tab | `↑↓ move · Enter connect · Ctrl+S star · Delete remove`; each works from the search field (KEY-61, KEY-70, KEY-72, KEY-74) |
| KEY-161 | 2 | sandbox | Locations tab, and while searching | `↑↓ move · Enter connect · Ctrl+S star` |
| KEY-162 | 2 | sandbox | Specialty tab | `j/k move · Enter connect · f star · / search · 1-4 tabs`; each works there |
| KEY-163 | 2 | sandbox | Settings tab | `j/k move · Enter toggle · h/l protocol · / search · 1-4 tabs`; each works there |
| KEY-164 | 3 | sandbox | Each tab | No hint names a key that does nothing on that tab, and the README's key table agrees with the hints |
