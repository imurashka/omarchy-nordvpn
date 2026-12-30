# Using the NordVPN panel

## Connection and map

The panel shows the VPN protocol, the country's flag, the city, and the server number. After a connect to **Fastest server** or to a server group, that name stands before the place (**Fastest server › 🇵🇱 Warsaw**). Double VPN shows both countries: where your traffic goes in, then where it comes out (**🇸🇪 Sweden › 🇳🇱 Amsterdam**). When there is no room for the name of the entry country, its flag stands alone. Hold the pointer on the line, or on the shield in the bar, to read the whole of it: both names, the host name of the server (`se-nl18.nordvpn.com`), and **Post-quantum encryption** or **Encrypted Client Hello** when this connection has it. A change of these two in **Settings** shows there after the next connect. While connected, you can see your IP address, uptime, traffic in both directions, and server load.

With more than one monitor, each bar has the shield and the panel, and all show the same: a connect you start on one monitor can be cancelled on another.

The route on the map grows toward the server while NordVPN connects. A dot marks the server and rings mark your favorites. The dot beside the name with a house is your home: the panel uses your system time zone to find your home city in NordVPN's city list. If it finds no match, the map shows the server alone.

When you open the panel, `Enter` presses the first action. Depending on the state, it can connect, cancel, reconnect, or resume. When you pause, you can choose 5, 15, or 30 minutes, or 1 or 24 hours. The panel highlights the length you used last.

**Quick connect** lets NordVPN pick the server, as the button in NordVPN's own app does, and the line over it says so: **Fastest server**. A right click on the shield and the [shell commands](#shell-commands-ipc) `connect ""` and `toggleVpn` do the same. In a pause they all do what **Resume now** does: they connect you to the place you paused. To go back to a place you used before, press it on **Favorites**, which lists your recent places.

While NordVPN connects, **Cancel** is the only VPN button, as in NordVPN's own app. Places and protocols are dimmed until it is done. **Cancel** stops a connect you started in the panel at once. The `nordvpn` command cannot cancel a connect started elsewhere (in a terminal, or by auto-connect), so there the panel disconnects as soon as it has ended, 30 seconds at most. If you cancel while switching places, the VPN stays off. A setting is dimmed while NordVPN saves it; everything else keeps working.

When NordVPN does not answer for 5 seconds, the panel says so and shows neither the state of the VPN nor its buttons: your VPN may still be on. It keeps asking and comes back by itself. This is also what you see for a moment while NordVPN's service restarts. If nothing changes, restart the computer.

When NordVPN answers but its settings cannot be read, the line over the buttons says so, the shield is empty even while the VPN is connected, and **Settings** shows a dash in place of each switch until they can.

What you change in a terminal or in NordVPN's app shows here too: after a second in the open panel, and after 10 seconds on the shield in the bar (`omarchy bar set imurashka.nordvpn refreshIntervalSec 30` makes it 30 seconds; 3 to 600 are possible). That includes Kill Switch when it blocks the internet. One thing waits until you open the panel: a logout made elsewhere while the VPN is off.

When something does not work, the map goes dark and the panel says over it what did not work, and why in NordVPN's own words. The line at the top goes on saying where you are, since your old connection may still be up. This notice goes when you next connect, disconnect, pause or change a setting, with its **✕** or `Esc`, and when the panel closes. Another tab, a search or a star leaves it. Some errors have a link to a page of NordVPN's under them: **Open help guide** after too many connects, **Get help** (NordVPN's Support Center) after a failed connect, **Renew subscription** when your plan has expired, and **Get dedicated IP** or **Select location** for Dedicated IP.

With Kill Switch on, the computer has no internet while the VPN is off or paused. The icon is then in the warning color, and the panel says why: at the top, or in a pause over the buttons. The same warning comes while you are connected with [Route traffic through the VPN](#security-and-privacy) off.

When the time of a pause is up, NordVPN tries once to connect again. If that fails, the VPN stays off, and the panel says that NordVPN could not connect you. If the panel was closed, it says so the next time you open it.

## Search and saved places

- **Search** finds countries by their local or English name, or by country code, also as `UK`, `USA` and `UAE`. It also finds cities and specialty servers. After the places it lists the specialty servers that are there: `netherlands` finds the Netherlands, then Double VPN and Onion Over VPN in the Netherlands. With the name of a group in it (`double netherlands`) it finds the place in that group only. For Double VPN these are both ways: out in the Netherlands (**Any country › Netherlands**), then in through the Netherlands (**Netherlands › Sweden** and the others). `Enter` takes the first. With two countries (`sweden netherlands`) it finds Double VPN in through Sweden and out in the Netherlands. Exact matches come first, followed by matches at the start of the name, at the start of a word, and anywhere else, so `de` finds Germany before Dedicated IP. Accents are optional. If nothing matches what you typed, search tries the same keys on your other keyboard layouts. `Esc`, or the ✕ in the field, empties it and brings the tabs back.
- **One server** is found by its number: `#277`, by its name in NordVPN's command: `pl277`, or by its place and number: `Poland 277`, `Warsaw 277`. NordVPN adds and removes servers, so a number can be gone later. The row shows the country with the number, and the city under it. Double VPN servers are named with both countries: **Sweden › Netherlands #18**, and `sweden netherlands 18` finds it. `Enter` connects at once only when you typed the number of exactly one server. Several countries have a server #1, and after half of a number the panel cannot know which one you mean: then choose the row with `↓` or the mouse. A search shows 50 servers at most and only those that work with your VPN protocol; when another protocol has what you typed, the panel says so. With a server group open on **Specialty**, the servers of that group come first. A search does not find dedicated IP servers.
- **Favorites** opens first when you have a favorite or a recent place. It shows the fastest server, your favorites, and then your recent places, six at most. To make a place a favorite, press the star that shows on its row under the pointer, or `Ctrl+S`. A place in a server group has the icon and the name of the group (**Onion Over VPN › Netherlands**), so you can tell it from the same place without it. In Double VPN it says the way instead, with the group's name under it: **Any country › Netherlands**, or **Sweden › Denmark** where there is one entry country only. A server has its number in its name (**Poland #277**). When NordVPN does not have it any more, or your VPN protocol cannot use it, the row stays without its city, and a press shows what NordVPN says. Use `Delete` with an empty search field to unstar a favorite or remove a recent place.
- **Locations** lists the fastest server and every country with its number of servers. A country with several cities says how many, and opens to show them. Country names follow the shell language. City names stay in English.
- **Specialty** lists the server groups for your VPN protocol and explains what each group does. Examples include Double VPN, Onion Over VPN, and Dedicated IP. Select a group to connect, and NordVPN picks the country. To pick it yourself, open the group: Double VPN, Onion Over VPN and, with NordWhisper, Obfuscated show the countries where they have servers, and a country with several cities opens too. While you scroll through a long list, the group or country you are in stays at its top, and its arrow closes it. A search that starts on this tab lists the groups before the plain places, unless a plain place fits better: `it` finds Italy first. Dedicated IP and Dedicated Server do not open, since NordVPN takes those servers from your account, and **Standard VPN Servers** are the ones on **Locations**.
- **Double VPN** goes through two countries. The panel always writes them in the order of your traffic: **Sweden › Netherlands** goes in through Sweden and comes out in the Netherlands, the country that sites see. Sweden is the entry country here and the Netherlands the exit country. Open Double VPN to choose the exit country. A flag in this list is always the one of the exit country. The line under each country says how it is reached: **Sweden › Denmark**, or **Any of 3 countries › Netherlands**. Select the exit country, and NordVPN picks the entry country. To pick it yourself, open the exit country and select **Sweden › Netherlands**. The panel then asks NordVPN for a good server of these two countries. You can star **Sweden › Netherlands** like any place, it is one of your recent places, and **Reconnect** and **Resume now** keep it. If NordVPN has no server for it, the panel says so and never takes another entry country.

A press on a place, a group or a server always connects, as in NordVPN's own app. On the place you are connected to, it connects you there again, through another server; on the server you are connected to, through the same one. After you connect to one server, **Reconnect** and **Resume now** go to that same server. To turn the VPN off, use **Disconnect**, or a right click on the shield.

## Settings and login

What you change most is on **Settings** itself. The rest is one level deeper, in the groups of NordVPN's own app: the pages **Security and privacy** and **General**. **Account details** has a page too. **Allowlist** and **Custom DNS** have pages of their own on **Security and privacy**. A press on such a row opens its page in the place of the tabs. `Esc`, or a press on the line with its name, goes back, one level at a time.

**Settings** has these rows, from top to bottom:

- **Kill Switch** needs NordVPN's firewall: while that is off, the switch is dimmed, as in NordVPN's own app, and its line says where to turn the firewall on: **Firewall** in **Security and privacy**.
- **Auto-connect** works as the switch in NordVPN's own app: when you turn it on, the computer connects to the fastest server at startup. That can be a far one: see [Known issues](../README.md#known-issues). When you turn the switch off and on again, the place you chose is gone and it is the fastest server again.
- **Auto-connect to** opens a list where you choose the place: the fastest server, a server group, a country or a city, with the search over it. A server group opens here as on **Specialty**, so the computer can connect at startup to Double VPN in the Netherlands, for example. The list and its search have no single servers, and you cannot choose the entry country of Double VPN, because NordVPN does not take a server here. It is dimmed while **Auto-connect** is off. A press on a place saves it and leaves the VPN as it is, and the list stays open. `Esc`, or a press on the line over the list, goes back to **Settings**. The `nordvpn` command does not say which place is saved, and while **Auto-connect** is on the row tells you so. The panel names only the one you have just chosen, until you close the panel or use another window.
- **Protocol** has a button for each: **NordLynx**, OpenVPN over **UDP** or **TCP**, and NordWhisper (**Whisper**). While the VPN is connected or paused, a new protocol asks first: **Reconnect now** changes it and connects you to the same place again. When the new protocol does not have your server group or your server, the question says so. To use another protocol than NordLynx, turn post-quantum encryption off first: until then NordVPN refuses the others, and the panel says so without asking. The panel never turns it off for you.
- **Security and privacy** opens [its page](#security-and-privacy).
- **Real-time protection**: when it goes on, NordVPN removes your own DNS servers. If you have any, the panel asks first, and **Cancel** changes nothing.
- **General** opens [its page](#general).
- **Account** shows the email you are logged in with and **Log out**. The prompt selects **Cancel** first. It says that the VPN disconnects only while you are connected. With Kill Switch on, it also says that the computer has no internet until you connect again, as Kill Switch stays on. **Log out** runs `nordvpn logout` in the background, with no terminal, and the panel shows the login. If you logged in with an access token, a note under the field says that the token still works until you revoke it in Nord Account (**Get an access token** opens that page); the panel never revokes it, as the same token may log in other computers. The note goes when the panel closes or a login starts. If the logout fails, the panel shows the error and you stay logged in.
- **Plan** shows your subscription, and **Manage** opens your subscriptions in Nord Account in the browser.
- **Account details** opens a [page](#account-details) with the date of your account, your paid add-ons, MFA and NordVPN's terms.

### Security and privacy

- **Post-quantum encryption** works only with NordLynx, and NordVPN turns it on in a new installation. With another protocol its switch is dimmed. After you change it while connected, the panel says that you need to reconnect.
- **Allowlist** shows the ports and subnets that go past the VPN and opens [their page](#allowlist).
- **Custom DNS** shows your own DNS servers and opens [their page](#custom-dns).
- **LAN discovery** works both ways: you reach the devices on your home network, and they can reach this computer. When it goes on, NordVPN removes the private subnets on your allowlist. If you have any, the panel asks first, and **Cancel** changes nothing.
- **Firewall** lets NordVPN use the firewall of the system. It cannot go off while Kill Switch is on: the panel then says to turn Kill Switch off first.
- **Route traffic through the VPN** is on, and almost everybody should leave it on. Off, the VPN connects but carries nothing, and NordVPN still says that you are connected. With **Firewall** on the computer then has no internet; with **Firewall** off too, sites see your real address. While you are connected like this, the shield in the bar is in the warning color, and its tooltip and the line over the buttons say why. When you turn it on again while connected, the panel says to reconnect if the internet does not come back: when NordVPN's service started with routing off, nothing gets out before a reconnect. NordVPN refuses to turn routing off while Meshnet is on.
- **Firewall mark** is the number that NordVPN puts on its packets, for firewall rules of your own. Type it in hex, such as `0x1234`, and press **Save**. By keyboard, `Enter` on the row puts you in the field, `Enter` there saves, and `Esc` brings the saved mark back. The field shows the mark that NordVPN has saved. A new one works only after a restart of NordVPN's service or of the computer: the panel says so, and does not restart anything. The field is off while **Firewall** is off.
- **Ignore ARP requests** keeps the computer from answering devices on the local network that look for the address of the VPN. Turn it off only when your network needs those answers. Omarchy has the same protection by itself, so there the switch makes no difference.
- **Encrypted Client Hello** hides the server's name while the VPN connects. It works only with NordWhisper. With another protocol NordVPN does not say whether it is on, so the row has a dash in the place of the switch. After you change it while connected, the panel says that you need to reconnect.

### Allowlist

What is on the allowlist goes past the VPN, at once and without a reconnect. Sites that you reach this way see your real address.

- **Use allowlist** opens the fields. NordVPN itself has no such switch, only the list, so with nothing on it the switch is off again when you leave the page. When you turn it off with entries on the list, the panel asks first, because that deletes them.
- **Add a port or a range** takes a port, such as `53`, or a range, such as `3000-3010`, for TCP, UDP or both. By keyboard, `←` and `→` on the row choose the protocols, `Enter` puts you in the field, `Enter` there adds the port, and `Esc` leaves the field. A port is one of this computer, not of the site: with 443 on the list, web pages still go through the VPN. NordVPN warns that an allowlisted port may accept connections from outside your network. With **Firewall** off, the ports do nothing.
- **Add a subnet** takes an IPv4 address with a prefix, such as `198.51.100.0/24`; one address is `198.51.100.7/32`. If it covers subnets that are on the list, NordVPN deletes those: the panel names them and asks first, and **Remove** goes on. Before a very large one (`/8` or wider) the panel shows which addresses it covers, says that their traffic will bypass the VPN and Kill Switch, and asks; **Add** adds it, and NordVPN's own warning follows. A private subnet cannot be added while **LAN discovery** is on: the panel offers to turn that off, and then you press **Add** again.
- **Each entry** has a button that deletes it. By keyboard it is `Enter` or `Delete` on its row.

When an entry is not added because something was changed elsewhere a moment ago, the panel says so and keeps your text. A half-typed entry stays until you leave the page.

The list is the one NordVPN has saved, also when you change it in a terminal. NordVPN puts neighbouring ports together, so a port next to a range becomes a part of it.

### Custom DNS

With **Use custom DNS** on, NordVPN uses your DNS servers in place of its own, at once and without a reconnect.

- **Use custom DNS** opens the field for the first server. NordVPN itself has no such switch, only the list, so with no server on it the switch is off again when you leave the page. Real-time protection works only with NordVPN's own DNS: when it is on, the panel asks first, and **Continue** turns it off. When you turn **Use custom DNS** off with servers on the list, the panel asks too, because that deletes them.
- **Add a DNS server** takes an IPv4 address, such as `9.9.9.9`, typed or pasted. By keyboard, `Enter` on the row puts you in the field, `Enter` there adds the server, and `Esc` leaves the field. After a server is added you can type the next one, up to three.
- **Each server** has a button that deletes it. By keyboard it is `Enter` or `Delete` on its row.

The list is the one NordVPN has saved, also when you change it in a terminal. NordVPN warns that a third-party DNS may limit website availability. While the VPN is connected, NordVPN's own DNS answers in the place of many less known public servers. A server with a private address, such as a Pi-hole at home, does not work then: with **Firewall** on, as it is by default, no site is found by its name, and so the internet seems to be gone. The note under the field speaks of the first, and a line under the server's address of the second. See [what was measured](nordvpn-cli.md#set-dns).

### General

- **Notifications** are NordVPN's own, on connect and disconnect, only while **Tray icon** is on: NordVPN's tray icon sends them.
- **Tray icon** is NordVPN's own icon in the tray.
- **App performance data** says whether NordVPN gets it (its analytics consent).
- **Default settings**: **Restore** runs `nordvpn set defaults` after a prompt that selects **Cancel** first: the settings go back to NordVPN's own, and the VPN disconnects; Kill Switch, App performance data and the login stay. The prompt speaks of the disconnect only while you are connected. With Kill Switch on, it also says then that the computer has no internet until the next connect. With DNS servers of your own or with an allowlist, it says that they will be removed. When Restore puts back another **Firewall mark**, the panel then asks for the restart that it needs.

### Account details

What `nordvpn account` says besides the email and the subscription, in NordVPN's own words. There is nothing to change here, and the panel saves none of it.

- **Account created** is the date you made your NordVPN account.
- **Dedicated IP** and **Dedicated Server** say until when you have these paid add-ons, or `Inactive` when you have none.
- **Multi-factor authentication (MFA)** says whether logging in to your account asks for a second proof. You turn it on in Nord Account.
- **Terms of Service**, **Auto-renewal terms** and **Privacy Policy**: **Open** shows the document in the browser.

A dash means that NordVPN has not said it.

### Login

Before the first login, NordVPN asks whether it may collect app performance data. The panel asks this for it, in place of the login card, in the words of NordVPN's command and its Linux app, with NordVPN named as the one who asks: **Don't allow** or **Allow** runs `nordvpn set analytics off` or `on`, and the login card follows. The cursor starts on **Don't allow**, so an `Enter` out of habit never says yes. `Esc` closes the panel and answers nothing; the next open asks again. **Privacy Policy** opens Nord's page. Every button that opens a page or a terminal also closes the panel, so it does not cover the new window. You can change the answer later in **Settings**, under **General**. After some NordVPN updates you may find yourself logged out and asked about app performance data. NordVPN does this, not the panel: answer, then log in again.

There are two ways to log in:

- **In the browser.** **Log in to NordVPN** opens NordVPN's login page in your browser: the panel runs `nordvpn login` in the background, opens the page it prints, and closes to make room for the browser. Log in there and press **Continue**; when the browser asks to open NordVPN, allow it. A small terminal of NordVPN's own then logs the client in and says Welcome; `Enter` closes it (NordVPN's source says it also closes by itself after 10 seconds). The panel sees the login by itself. For 10 minutes the card pulses and says to press it again for a new login page, or to paste an access token, if nothing opened.
- **With an access token**, in the field under the card. **Get an access token** opens Nord Account's token page. The field shows dots only, never the text. `Enter` or **Log in** runs `nordvpn login --token` and gives it the token at NordVPN's own hidden prompt, so no other program sees it in the list of processes. The field is emptied at once, and also when the panel closes. Text that is not a token runs nothing, and the line under the field says so. An error of the login shows under the field and goes when the screen changes.

With Kill Switch on, the browser has no internet while you are logged out (the VPN cannot come up before the login), so the browser card and **Get an access token** are dimmed and off, and the login shows **Turn off Kill Switch** first. Kill Switch then stays off, also after you log in, as in NordVPN's own app: a line says so, and **Turn on Kill Switch** turns it on again there; after the login, Settings does. An access token works with Kill Switch on, as the client's own calls to Nord pass it.

If the client is missing, its service is down, or your user on this computer may not use the service, choose **Set up NordVPN**. It runs the Omarchy installer in a terminal and skips steps that are already done. At the end it offers a restart of the computer, which a new installation needs.

## Buy me a coffee and updates

Right of the head, an animated dot cup (a different one every minute) with **Support** under it opens the author's Buy Me a Coffee page. The word stays in English in every language. When a new version is out, the Update button takes its place.

The plugin checks for a new release every six hours and when the network comes back. When one is out, the shield in the bar gets a dot, the tooltip names the version, and Omarchy shows one notification for that version. The panel's head shows an **Update** button with a **What's new in …** link under it, which opens the release notes in the browser. **Update**, in the panel or in the notification, runs `omarchy plugin update imurashka.nordvpn` in a floating terminal: it shows the changes and asks before it installs them. Then Omarchy's shell restarts, as at the end of `omarchy update`, because a running shell does not load the new files. The VPN stays as it is.

After `omarchy plugin update` in a terminal of your own, the old version still runs. The panel then shows **Restart shell** with "1.2.0 is installed" under it, the dot stays on the shield, and the tooltip says the same. The button runs Omarchy's `omarchy restart shell`.

## Keys

| Where | Keys |
|---|---|
| Search field | The keyboard is there on every tab but **Settings**. Type to **search**. Move with `↑` and `↓`. `↑` from the first row goes on to the tabs and then to the buttons under the map, where `←` `→` move the cursor; typing still searches. `Enter` acts when the cursor shows.<br>**Open a server group or a country** with `→` at the end of the query. `←` goes back one level and closes it: from any city to its country, from any country to its group. In all other cases `←` and `→` move the caret.<br>**Star or unstar** a place with `Ctrl+S`. On **Favorites**, `Delete` with the field empty takes a place out.<br>**Switch tabs** with `Alt` and `1` `2` `3` `4`, from everywhere, also out of a search or a page of **Settings**. `Tab` goes to the next panel on the bar, as in every panel of Omarchy.<br>**Exit** with `Esc` to close the pause lengths, clear the search, close the notice over the map, go one level back from the places for auto-connect or a page of **Settings**, then close the panel. |
| Elsewhere | **Move and act** with `↑` `↓` and press `Enter` or `Space` to activate. Use `←` `→` to move between buttons, tabs or protocols. `↑` from the buttons goes to the link under an error.<br>**Search** from **Settings** by typing: a letter or a digit is never a command. `/` goes to the search with nothing typed. On a page of **Settings** letters and digits work only in a field.<br>**Switch tabs** with `Alt` and `1` `2` `3` `4`. Use `Tab` for the next panel on the bar. `Esc` closes the pause lengths, then the notice over the map, then goes one level back, then closes the panel. A page of **Settings** opens with no cursor: the first arrow key shows it.<br>On the login screen the keyboard is in the paste field: `Ctrl+V` pastes, letters are typed, `↑` `↓` move the cursor, and the cursor moves to the field's row while it has text, so `Enter` logs in with it; `Esc` empties the field, then closes the panel. |

In the bar: left click opens the panel, right click disconnects when the VPN is on, cancels while it connects, resumes a pause, and is Quick connect when the VPN is off (while NordVPN does not answer it only asks again), middle click refreshes.

The line at the bottom of the panel names the keys that work where the cursor is, for example `→ open` on a country with several cities. When you use the mouse it names the keys of the tab or page, whatever row you point at; only an entry of **Allowlist** or **Custom DNS** has keys of its own.

## Shell commands (IPC)

```sh
omarchy-shell imurashka.nordvpn toggle              # also open, close
omarchy-shell imurashka.nordvpn connect c:DE        # "" for Quick connect
omarchy-shell imurashka.nordvpn connect t:US:New\ York
omarchy-shell imurashka.nordvpn connect g:Double_VPN
omarchy-shell imurashka.nordvpn connect g:Double_VPN:NL
omarchy-shell imurashka.nordvpn connect p:SE:NL     # Double VPN, in through Sweden, out in the Netherlands
omarchy-shell imurashka.nordvpn connect s:pl277
omarchy-shell imurashka.nordvpn disconnect
omarchy-shell imurashka.nordvpn toggleVpn
omarchy-shell imurashka.nordvpn openView settings   # favorites, locations, specialty, settings
omarchy-shell imurashka.nordvpn status              # disconnected, connecting, connected, paused, unknown
```

Use `r` for the fastest server, `c:<ISO code>` for a country, `t:<ISO code>:<city>` for a city, `g:<group>` for a server group, alone or with a place: `g:Double_VPN:NL`, `g:Double_VPN:US:New\ York`, `p:<entry>:<exit>` for Double VPN through two countries, or `s:<server>` for one server by its name: `s:pl277`, `s:se-nl18`. For a key that it does not know `connect` answers "unknown target". While NordVPN connects, it answers "Connecting to NordVPN is already in progress." and changes nothing. While NordVPN does not answer, `status` is `unknown`, and `toggleVpn` says why and changes nothing.
