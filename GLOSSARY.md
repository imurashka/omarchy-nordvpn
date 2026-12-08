# Glossary

The words the panel, the code and the tickets use for NordVPN things.

**Target**: a place to connect to: the recommended server, a country, a city, or a server group. Each target has a key, the short text that favorites, recents and the last target are saved as.
_Avoid_: destination, location (for one target).

**Catalog**: every country and city Nord has servers in, with their server counts and coordinates.
_Avoid_: server list.

**Place**: a point on the map: a city with coordinates, the country it is in. A target has a place when the catalog knows where it is.

**Home**: the place of the user's time zone, drawn on the map.

**Favorite**: a target the user starred. Favorites are listed first on the Favorites tab.

**Recent**: one of the last targets connected to that is not a favorite. Recents are listed under the favorites on the Favorites tab and can be dropped from it.

**Last target**: the target `c`, the bar icon's right click and the `connect ""` call connect to: the last one connected to, or the recommended server.

**Head**: the top of the panel: the state's glyph, the title with the protocol, and the line that says where you are or the state.
_Avoid_: hero.

**Area**: one part of the page that the keyboard cursor moves between: setup, consent, sign-in, main (the buttons under the map), tabs, content.

**Consent**: NordVPN's analytics consent, whether the client may send app performance data (`User Consent` in `nordvpn settings`: `enabled`, `disabled` or `undefined`). While it is `undefined` every `nordvpn login` asks it first, so the signed-out panel asks it itself (the consent step) and answers with `nordvpn set analytics on|off`.

**Cursor**: the keyboard's place on the page: an area, and inside it one item. The mouse moves it too.

**Row**: one item of a list the panel shows: a header, the recommended server, a country, a city, or a server group.

**Way in**: how the panel's own connect was made when it was not to a country or city: the fastest server or a server group. The head names it before the place (`Fastest server › 🇵🇱 Warsaw, Poland`), and its row is the current one, while the server stays the one that connect landed on.
