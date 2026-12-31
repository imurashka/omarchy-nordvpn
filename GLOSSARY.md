# Glossary

The words the panel, the code and the tickets use for NordVPN things.

**Target**: a place to connect to: the fastest server, a country, a city, a server group, alone or in a country or city ("Onion Over VPN › Netherlands"), a pair of Double VPN ("Sweden › Netherlands"), or one server. Each target has a key, the short text that favorites, recents and the last target are saved as (`Target.js`).
_Avoid_: destination, location (for one target).

**Entry**, **exit**: the two countries of Double VPN. Traffic goes in at the entry and comes out at the exit, the one that sites see. In a text for users: entry country, exit country. They are always written in this order: "Sweden › Netherlands". A place alone is the exit, "Any country › Netherlands", and so is the country in `nordvpn status`.
_Avoid_: via, hop, first and second country.

**Pair**: an entry and an exit that Double VPN connects, a target of its own (key `p:SE:NL`). NordVPN's command knows no pairs, only their servers. In a text for users write both names, not "pair".

**Server's name**: what `nordvpn connect` takes for one server, the first part of its host name: `pl277`, and `se-nl18` for Double VPN from Sweden to the Netherlands. The panel shows the same server as "Poland #277" and "Sweden › Netherlands #18".
_Avoid_: hostname (for the name alone).

**Server group**: a kind of servers that `nordvpn groups` names and `nordvpn connect` takes: Double VPN, Onion Over VPN, Obfuscated, Dedicated IP and others. Which ones there are depends on the protocol. In the panel they are on the Specialty tab, as "Specialty servers".

**Fastest server**: the server that NordVPN picks when it gets no place. The code and its comments call it the recommended server (`recommended`, key `r`).

**Catalog**: every country and city Nord has servers in, with their server counts and coordinates. It does not say which servers there are or in which groups: that is the list of servers (`Servers.js`).
_Avoid_ in the code and the docs: server list. The panel's texts say it for the catalog and for the list of servers alike.

**Cached list**: a list of NordVPN's API that is kept in a file of the cache and downloaded once a day (`Cached.qml`): the catalog, and the list of servers. An answer that is no such list never takes the place of the file.

**Service**: in the panel's texts, NordVPN's `nordvpnd`, the program in the background that does the work of the `nordvpn` command; the code and [nordvpn-cli.md](docs/nordvpn-cli.md) call it the daemon. In the code, `Service.qml`, the plugin's part that asks NordVPN and runs its commands, one for all monitors. Where it could be either, say "NordVPN's service" or "the plugin's service".

**Place**: the everyday word for a target, in the texts, the docs and much of the code ("recent places"). On the map: a point, a city with coordinates and its country. A target has one when the catalog knows where it is.

**Home**: the place of the user's time zone, drawn on the map.

**Favorite**: a target the user starred. Favorites are listed on the Favorites tab, under the fastest server.

**Recent**: one of the last six targets that the panel connected to, when it is not a favorite. The fastest server is never one. Recents are listed under the favorites on the Favorites tab and can be dropped from it.

**Quick connect**: a connect with no place, so NordVPN picks the server: the button, the bar icon's right click and the `connect ""` and `toggleVpn` calls. In a pause each of them is Resume now.

**Last target**: the target the panel connected to last, or the fastest server. Reconnect and Resume now go there when NordVPN names no place, or when it is the place NordVPN names.

**Auto-connect place**: the target NordVPN connects to at startup. NordVPN holds it, and its command never prints it.

**Command**: what one press asks of NordVPN, as one run of `nordvpn`: a connect, a setting, a change of a list, a logout. It is in the queue (`Queue.js`) from the press until the panel can see its result, and goes through these phases: it _waits_ for an earlier command, _prepares_ (what it needs is read: the server of a pair, or the settings before a change of a list), _runs_, and has _ended_, until a read shows what it did. A command that only reads (`status`, `settings`) is a read, not one of these.

**Head**: the top of the panel: the state's glyph, the title with the protocol, and the line that says where you are or the state; at the right the Support cup, or the button Update or Restart shell. Its height is always the same. The code calls it hero (`HeroBar.qml`, `heroLine`).
_Avoid_: hero (in a text).

**Caption**: the line over the buttons under the map (`mainCaption` in the code): your IP address, where Quick connect goes, or what is going on or wrong.

**Notice**: what the panel says over the map, which goes dark behind it: an error, what a change of a setting still needs, or a warning of NordVPN's. It has a title, a text, sometimes a link, and an x. In the code `Notices.js` keeps these and the notes that stand elsewhere: "Reconnect to apply changes" in the caption, and at the login that the access token still works.
_Avoid_: message, banner.

**Area**: one part of the panel that the keyboard cursor moves between: setup, waiting (no answer: nothing to press), consent, login (`signin` in the code), head (Support, or Update and What's new, or Restart shell), main (the buttons under the map), tabs, back (in the place of the tabs over a page), content.

**Page**: a group of rows one level deeper than the Settings tab, opened by a row and closed by `Esc`: the places for auto-connect, Security and privacy, General, Account details, and on Security and privacy the pages Allowlist and Custom DNS.
_Avoid_: submenu, section.

**No answer**: the last `nordvpn status` failed or took more than 5 s, so nobody knows how the VPN is. The panel then shows no state of the VPN. When the client says that the service is not running or that the user may not use it, the panel shows Set up NordVPN instead.
_Avoid_: disconnected, off, offline.

**Consent**: NordVPN's analytics consent, whether the client may send app performance data (`User Consent` in `nordvpn settings`: `enabled`, `disabled` or `undefined`). While it is `undefined` every `nordvpn login` asks it first, so the logged-out panel asks it itself (the consent step) and answers with `nordvpn set analytics on|off`.

**Continue link**: the `nordvpn://login?...&exchange_token=...` link behind the **Continue** button of Nord's success page after a login in the browser. The browser hands it to NordVPN's own `nordvpn://` handler, which logs the client in (`nordvpn click`, as `nordvpn login --callback` does). An exchange token works once.

**Access token**: a long-lived secret made on Nord Account's token page that logs the client in with no browser and no MFA (`nordvpn login --token`). It stays valid after a logout until it expires or is revoked in Nord Account.

**Cursor**: the keyboard's place in the panel: an area, and inside it one item. The mouse moves it too.

**Row**: one item of a list the panel shows: a header, the fastest server, a country, a city, a server group, a pair, a server, or a setting. A server group opens its countries, and a country its cities or, in Double VPN, its pairs; the rows that show then stand under it.
_Avoid_: nested row, child, submenu.

**Step**: what a press does, as a value that `Press.js` returns and the panel takes: a call of the service, a page, or a question. The yes of a question is the next step.

**Way in**: how the panel's own connect was made, not the country where Double VPN goes in (that is the entry): the place or the server that was pressed. When it is the fastest server or a server group, the head names it before the place where there is room (`Fastest server › 🇵🇱 Warsaw`), and its row is the current one, while the server stays the one that connect landed on.
