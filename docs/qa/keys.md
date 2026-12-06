# Keys, the cursor and focus

The panel is driven by the keyboard. The **cursor** is the highlight on one item of one **area**: the buttons under the map (`main`), the tabs (`tabs`), or the content of the tab (`content`); setup and sign-in are areas of their own. The **focus** is where typed text goes: the search field on the Favorites and Locations tabs and while searching, the panel itself on Specialty and Settings. The mouse moves the cursor too. The key logic is in `Cursor.js`; the keys reach it from `Panel.qml` (the panel) and `SearchBox.qml` (the search field).

The sandbox presses keys in `tools/cases/keys.js`. The cases here check what only the real layer-shell window shows: that the keys reach the panel at all, and real hover.

## Opening and closing

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-01 | 1 | sandbox, bar | State `connected`, favorites saved; open the panel | The Favorites tab shows. The cursor is on `Reconnect`. The search field has the focus (its caret blinks) |
| KEY-03 | 1 | sandbox, bar | KEY-01, then `Enter` | Presses `Reconnect` |
| KEY-07 | 1 | sandbox, bar | KEY-01, then type `ger` | The text goes to the search field; the tabs hide; Germany is listed; the cursor moves to the first result |
| KEY-10 | 2 | bar | Open the panel, press `Tab`, then `Shift+Tab` | `Tab` moves to the next panel on the bar; `Shift+Tab` to the previous one |

## The sign-out dialog

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| KEY-133 | 1 | bar | Dialog open; select `Sign out`, `Enter` | A floating terminal runs `nordvpn logout`; the panel turns to the sign-in card within 3 s of the logout |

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
