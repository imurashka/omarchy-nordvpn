# States of the client

What the panel shows in each state of the client, block by block, top to bottom: the head, the map, the caption and buttons under it, the numbers, the message line, the setup or sign-in card, the search, the tabs and the key hints. Every text is checked for truth: it must say what is really going on. What the buttons do is in [actions.md](actions.md).

The layout rule: the blocks never come and go with the connection, so the panel keeps one height while NordVPN works (connected, off, connecting, paused, blocked). Only setup and sign-in replace the lower blocks.

## The map

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| MAP-05 | 2 | sandbox, bar | State `paused` (the status prints only `Status` and `Pause time left`) | The map shows where the paused connection was, the arc dashed and still. Today the status names no place while paused, so the map can only know it from the panel |
| MAP-10 | 3 | bar | Panel open while connected | The packet moves smoothly; closing the panel stops the animation (no CPU use while closed) |

## The numbers

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-52 | 2 | bar | Panel open while connected | Uptime and traffic move every second |

## Setup and sign-in

| ID | P | Run | Case | Expected |
|---|---|---|---|---|
| ST-75 | 1 | bar | Click the setup card | A floating terminal runs `omarchy-install-service-nordvpn`; when it ends and NordVPN works, the panel shows the normal blocks without a restart |
| ST-76 | 2 | bar | State `no-access`; run the setup card, do not reboot | The panel still shows `No access to the service`: the group applies after a new login. The card's text says to reboot |
| ST-77 | 1 | bar | Click the sign-in card; finish the login in the browser | The panel shows the normal blocks within 3 s of the login, without reopening |
| ST-78 | 2 | bar | Click the sign-in card; close the terminal without logging in | The panel stays on the sign-in card; after 2 minutes it stops checking the account |
| ST-79 | 2 | bar | Stop `nordvpnd` while the panel is open; start it again | The panel turns to `Service not running` within a second, then back to normal; settings, groups and account are read again |
