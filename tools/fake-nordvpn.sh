#!/bin/bash
# A stand-in for `nordvpn` that prints and does what nordvpn-linux 6.2.1 does
# and keeps its state between calls, so the sandbox (tools/look-panel.sh,
# tests/integration/run.sh) can connect, pause and change settings without the
# real client. The texts, exit codes and where the fake differs are in
# docs/nordvpn-cli.md; tests/unit/fake.test.mjs holds the fake to it.
#
#   fake-nordvpn.sh init <preset> [VAR=value...]   start a state
#   fake-nordvpn.sh <nordvpn arguments...>          what `nordvpn` does
#   fake-nordvpn.sh browser-continue                what the browser gives back
#     after the last `login`: a new exchange token, printed in the Continue
#     link (nordvpn://login?...) that NordVPN's nordvpn:// handler passes to
#     `login --callback`.
#   fake-nordvpn.sh restart [seconds]               the daemon restarts: every
#     command says "Permission denied" for that long (0.7), then the VPN is
#     off, or connects when auto-connect is on. A command that waits ends with
#     "Error reading from server: EOF."
#   fake-nordvpn.sh crash [seconds]                 the same, but the socket is
#     missing for that long (5.2)
# The last three are not logged as calls, like init.
#
# The state lives in $FAKE_NORDVPN_DIR/state, a file of shell variables;
# every call is added to $FAKE_NORDVPN_DIR/calls, one line each.
# Presets: connected (Warsaw, Poland #282), double (Double VPN, United
# Kingdom to Netherlands #10), off, connecting (for good, with no command
# behind it), paused, signed-out, daemon-down, no-access, blocked (off with
# Kill Switch on), consent (signed out with analytics consent undefined: a
# fresh install, or the "light logout" after a NordVPN update; the fake has no
# regions, so it never grants consent by itself as the daemon does in the US,
# Canada, Japan and Australia).
#
# As in the real daemon, a change goes on when the command that asked for it is
# stopped (SIGTERM, SIGKILL), and a running connect holds back `disconnect`,
# `pause`, `logout`, `allowlist`, `set defaults`, `set killswitch`,
# `lan-discovery`, `protection`, `dns`, `firewall` and `arp-ignore`; `set
# protocol`, `post-quantum`, `routing` and `ech` save at once and answer at the
# end of the connect. A second `connect` is refused with exit 0. Only SIGINT to
# the `connect` itself cancels it.
#
# The servers it knows by name, and the places of its server groups, are those of
# tools/look-panel/servers.json, the same list that the panel gets in the sandbox.
#
# When the time of a pause is up the daemon connects once by itself, as any
# connect does: `status` says Connecting for CONNECT_SECONDS, and the variables
# below that make a connect fail leave the VPN off, with no message anywhere.
#
# Variables a case may set after the preset, or later:
#   CONNECT_SECONDS  how long a connect takes (default 0.2 s)
#   CONNECT_TIMEOUT  when the daemon gives a connect up (default 30 s). A connect
#                    that gets nowhere: CONNECT_SECONDS=99 CONNECT_TIMEOUT=2
#   LOOKUP_SECONDS   how long the daemon looks for a server at the start of a
#                    connect (default at once; the real one 0.1 s). Until then
#                    the command prints nothing, a SIGINT is lost, and
#                    `disconnect` says there is no VPN while the connect goes on
#   CONNECT_FAIL     the error of a connect that is refused before it starts, exit 1
#   CONNECT_FAIL_LATE the error of a connect that fails after its `Connecting
#                    to` line, exit 1; a VPN that was up is gone
#   CONNECT_LIMIT    how many connects get through before NordVPN's servers say
#                    "Too many connection attempts" (default no limit; the real
#                    one was 7). CONNECTS=0 forgives
#   DISCONNECT_SECONDS how long a `disconnect` takes (default at once); 999: it hangs
#   FROZEN           1: the daemon hangs. Every new command prints nothing for
#                    FROZEN_SECONDS (default 20) and then fails; one given up
#                    before changes nothing. Empty again: all goes on
#   FIREWALL         disabled: `set killswitch` changes nothing and exits 0
#   FWMARK           the firewall mark, as `settings` prints it (default 0xe1f1)
#   ROUTING, ARP_IGNORE, ECH  enabled (default) or disabled. The ECH line shows
#                    with PROTOCOL=nordwhisper only
#   ECH_BLOCKED      1: NordVPN turned ECH off for everybody
#   DNS              the user's own DNS servers, as `settings` prints them:
#                    "1.1.1.1, 8.8.8.8" (default none). `set protection on`
#                    deletes them
#   SUBNETS          the subnets on the allowlist, space separated (default
#                    none). `set lan-discovery on` deletes the private ones
#   PORTS            the ports on the allowlist, in rising order, each with its
#                    protocol unless it has both: "22 80/UDP 3000-3010/TCP"
#                    (default none)
#   GROUPS_FAIL      1: `groups` exits 1
#   COUNTRIES_FAIL   1: `countries` exits 1
#   SET_FAIL         the error every `set` and `allowlist` prints, exit 1
#   LOGIN_FAIL       the error every `login` prints after the consent
#                    question, exit 1
#   LOGIN_SECONDS    how long the daemon checks a token (default at once; the
#                    real one 0.2-0.8 s); 999: it hangs
#   LOGOUT_FAIL      the error `logout` prints while signed in, exit 1; the
#                    user stays signed in, and the VPN is down already
#   NO_IP, NO_COUNTRY 1: status leaves out that line
#   PAUSE_LEFT       seconds of pause left (paused preset)
#   EMAIL            the text after `Email address:`, or "" for no line
#   SUBSCRIPTION     the text after `Subscription:`, or "" for no line
#   CREATED, DEDICATED_IP, DEDICATED_SERVER, MFA  the same for the other lines
#                    of `account`
#   GROUP_LIST       the groups `groups` prints, space separated, over the real lists
#   SET_SECONDS      how long a `set` or `allowlist` takes (default at once)
#   ACCOUNT_SECONDS  how long `account` takes (default at once); it answers
#                    for the state when it started, as a slow read does
#   ACCOUNT_FAIL     the error `account` prints while signed in, exit 1: Nord's
#                    API gives the daemon no answer
#   FLOOD            a command (`settings`, `set`) that prints a million characters
#                    with no line break and then hangs, or ends with FLOOD_RC
#   SETTINGS_FAIL    1: `settings` prints its first two lines and exits 1
#   EMAIL_SPLIT      the email comes in two parts, the first with so many bytes
#   LATEST           a newer version of the client, which every command names
#                    first when it runs in a terminal
#   CONSENT          enabled, disabled (default) or undefined. Undefined: every
#                    `login` first asks the consent question and
#                    reads one character from stdin. It waits on an open stdin;
#                    at EOF it loops as the real client does, but stops after
#                    2000 lines with exit 124 (the real loop never ends)
#   VALID_TOKENS     the access tokens `login --token` takes, space separated
#   LOGIN_BY         browser (default) or token: how the user signed in, for
#                    what `logout` prints

# SIGINT ends a command, also while bash runs a program for it.
trap 'trap - INT; kill -INT $$' INT
# A dot in decimals, whatever the language of the machine.
export LC_ALL=C
dir=${FAKE_NORDVPN_DIR:?FAKE_NORDVPN_DIR is not set}
servers=$(dirname "${BASH_SOURCE[0]}")/look-panel/servers.json
state_file=$dir/state

VARIABLES="STATUS SERVER HOST IP COUNTRY CITY GROUP PAUSE_END PAUSE_LEFT
  LAST_SERVER LAST_HOST LAST_COUNTRY LAST_CITY LAST_GROUP BY_NAME CONNECTED_AT CONNECT_ID CHOSEN_AT CONNECTS DISCONNECTS
  TUNNEL_PROTOCOL TUNNEL_PQ TUNNEL_ECH STARTS DOWN DOWN_UNTIL FROZEN FROZEN_SECONDS
  PROTOCOL FIREWALL FWMARK ROUTING ARP_IGNORE ECH ECH_BLOCKED KILLSWITCH AUTOCONNECT AUTOCONNECT_PLACE AUTOCONNECT_GROUP LAN PORTS SUBNETS PROTECTION DNS PQ NOTIFY TRAY LOGIN PROBLEM EMAIL SUBSCRIPTION CREATED DEDICATED_IP DEDICATED_SERVER MFA
  FLOOD FLOOD_RC SETTINGS_FAIL EMAIL_SPLIT LATEST CONSENT LOGIN_BY ATTEMPT EXCHANGE_TOKENS VALID_TOKENS
  CONNECT_SECONDS CONNECT_TIMEOUT LOOKUP_SECONDS CONNECT_FAIL CONNECT_FAIL_LATE CONNECT_LIMIT DISCONNECT_SECONDS
  GROUPS_FAIL SET_FAIL LOGIN_FAIL LOGIN_SECONDS LOGOUT_FAIL COUNTRIES_FAIL NO_IP NO_COUNTRY GROUP_LIST SET_SECONDS ACCOUNT_SECONDS ACCOUNT_FAIL"

defaults() {
  local v
  for v in $VARIABLES; do printf -v "$v" ''; done
  STATUS=disconnected PAUSE_END=0 CONNECTED_AT=0 CHOSEN_AT=0 CONNECTS=0 DISCONNECTS=0 STARTS=0 DOWN_UNTIL=0
  PROTOCOL=nordlynx FIREWALL=enabled KILLSWITCH=disabled AUTOCONNECT=disabled LAN=enabled PROTECTION=disabled PQ=enabled NOTIFY=disabled TRAY=disabled
  FWMARK=0xe1f1 ROUTING=enabled ARP_IGNORE=enabled ECH=enabled
  LOGIN=yes EMAIL=someone@example.com SUBSCRIPTION="Active until Aug 14, 2027" CONSENT=disabled LOGIN_BY=browser
  CREATED="Jan 3, 2020" DEDICATED_IP=Inactive DEDICATED_SERVER=Inactive MFA="Turned on"
  VALID_TOKENS=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
  CONNECT_SECONDS=0.2 CONNECT_TIMEOUT=30 FROZEN_SECONDS=20
}

save() {
  local v
  for v in $VARIABLES; do printf '%s=%q\n' "$v" "${!v}"; done >"$state_file.$BASHPID" && mv "$state_file.$BASHPID" "$state_file"
}

load() {
  defaults
  # shellcheck source=/dev/null
  [[ -f $state_file ]] && source "$state_file"
}

# One change of the state at a time. It reads the state again first.
lock() { exec {lock_fd}>"$dir/lock"; flock "$lock_fd"; load; }
unlock() { exec {lock_fd}>&-; }

# Sleeps without a program of its own, so a stopped command leaves none behind.
nap() {
  [[ -n $nap_fd ]] || exec {nap_fd}<> <(:)
  read -rt "$1" -u "$nap_fd"
}

# Milliseconds: the time now in $now, and "1.5" seconds in $ms.
now() { now=$((${EPOCHREALTIME/./} / 1000)); }
ms() { printf -v ms '%.3f' "${1:-0}"; ms=$((10#${ms/./})); }

# Runs a change as the daemon does: it goes on when the command that asked for
# it is stopped. The command prints what the daemon says, line by line, and
# ends with its exit code.
daemon() {
  local line said
  exec {said}< <(exec </dev/null 2>/dev/null; trap '' INT TERM HUP PIPE; trap 'echo "rc $?"' EXIT; "$@")
  job=$!
  [[ -n $canceled ]] && cancel
  while IFS= read -ru "$said" line; do
    [[ $line == "rc "* ]] && exit "${line#rc }"
    echo "$line"
  done
  exit 1
}

# SIGINT to a `connect` asks the daemon to cancel it.
cancel() { canceled=1; [[ -z $job ]] || : >"$dir/cancel.$job"; }

# A command that waits for the daemon while it restarts gets this.
same_daemon() {
  [[ $STARTS == "$starts" ]] && return
  echo "Error reading from server: EOF."
  exit 1
}

# The daemon's network code, which a running connect holds to its end: what
# needs it waits here, and goes on with the state locked.
network() {
  while :; do
    lock
    same_daemon
    [[ $STATUS != connecting && -z $FROZEN ]] && return
    unlock
    nap 0.05
  done
}

# What the daemon takes for the name of a server (tag.go), and not for a place.
server_name() { [[ $1 =~ ^[a-zA-Z]{2}-?[a-zA-Z]*[0-9]+$ ]]; }

# The line of a server in the list, by its name.
server_line() { grep -iFm1 "\"hostname\":\"$1.nordvpn.com\"" "$servers"; }

# Can the protocol use the servers of these lines (stdin)? Prints those it can.
usable() {
  local id
  case $PROTOCOL in openvpn_udp) id=3 ;; openvpn_tcp) id=5 ;; nordwhisper) id=51 ;; *) id=35 ;; esac
  grep -F "{\"id\":$id,\"pivot\":{\"status\":\"online\"}}"
}

# The first server of the list in a country (code or name), a city ("" for any)
# and a group (its id in the API): name, host, country, city, and an empty group.
listed() {
  local country=${1//_/ } city=${2//_/ } host
  [[ $country == uk ]] && country=gb
  # A place comes with no apostrophes, as the client takes it.
  host=$(sed -e "s/'//g" -e "s/’//g" "$servers" | grep -iF -e "\"code\":\"$country\"" -e "\"country\":{\"name\":\"$country\"" |
    grep -iF "\"city\":{\"name\":\"$city${city:+\"}" | grep -F "{\"id\":$3}" | usable | grep -oE '"hostname":"[^.]+' | head -1)
  [[ -n $host ]] && server_line "${host##*\"}" | server_fields
}

server_fields() {
  sed -E 's/.*"name":"([^"]*)","hostname":"([^"]*)\.nordvpn\.com".*"country":\{"name":"([^"]*)","code":"[^"]*","city":\{"name":"([^"]*)".*/\1|\2|\3|\4|/'
}

# The server a place lands on: server name, host, country, city, group. $3 is
# the group of `--group`, which the daemon does not compare with a server's name.
place() {
  local a=${1,,} b=${2,,} g=${3,,} found
  if server_name "$a"; then
    found=$(server_line "$a") && echo "$(server_fields <<<"$found")$(group_name "$g")"
    return
  fi
  [[ $b =~ ^#?[0-9]+$ ]] && return 1
  if [[ -n $g && -n $a ]]; then
    case $g in
      double_vpn) found=$(listed "$a" "$b" 1) ;;
      onion_over_vpn) found=$(listed "$a" "$b" 3) ;;
      obfuscated) found=$(place "$a" "$b") ;;
      *) return 1 ;;
    esac
    [[ -n $found ]] && echo "$found$(group_name "$g")"
    return
  elif [[ -n $g ]]; then a=$g
  fi
  case "$a" in
    paused) echo "$LAST_SERVER|${LAST_HOST%.nordvpn.com}|$LAST_COUNTRY|$LAST_CITY|$LAST_GROUP" ;;
    ""|standard_vpn_servers) echo "Poland #318|pl318|Poland|Warsaw|" ;;
    pl|poland) [[ $b == krakow ]] && echo "Poland #250|pl250|Poland|Krakow|" || echo "Poland #282|pl282|Poland|Warsaw|" ;;
    de|germany) [[ $b == berlin ]] && echo "Germany #1100|de1100|Germany|Berlin|" || echo "Germany #1234|de1234|Germany|Frankfurt|" ;;
    nl|netherlands) echo "Netherlands #900|nl900|Netherlands|Amsterdam|" ;;
    se|sweden) echo "Sweden #400|se400|Sweden|Stockholm|" ;;
    gb|uk|united_kingdom) echo "United Kingdom #2000|uk2000|United Kingdom|London|" ;;
    fr|france) echo "France #700|fr700|France|Paris|" ;;
    us|united_states) [[ $b == new_york ]] && echo "United States #5000|us5000|United States|New York|" || echo "United States #6000|us6000|United States|Chicago|" ;;
    jp|japan) echo "Japan #600|jp600|Japan|Tokyo|" ;;
    double_vpn) echo "United Kingdom - Netherlands #10|uk-nl10|Netherlands|Amsterdam|Double VPN" ;;
    onion_over_vpn) echo "Switzerland Onion #2|ch-onion2|Switzerland|Zurich|Onion Over VPN" ;;
    obfuscated) echo "Poland #318|pl318|Poland|Warsaw|Obfuscated" ;;
    *) found=$(listed "$a" "$b" 11); [[ -n $found ]] && echo "$found" ;;
  esac
}

# The groups a protocol has.
groups_of() {
  if [[ $1 == nordwhisper ]]; then echo Obfuscated Standard_VPN_Servers Dedicated_Server
  else echo Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server; fi
}

# Whether a place is a special group that a protocol does not have.
lacks() {
  local groups
  groups=" $(groups_of "$1") "
  [[ ${2,,} =~ ^(double_vpn|onion_over_vpn|obfuscated)$ && ${groups,,} != *" ${2,,} "* ]]
}

# Why the daemon refuses a place, before it connects to it or saves it for
# auto-connect ($1 is how its sentence starts); nothing when it does not.
refusal() {
  local what=$1 to=${2,,} server
  if [[ $what == Auto-connect ]] && server_name "$2"; then
    echo "Auto-connect to a specific server is no longer supported. Use a country, city, or server group instead."
    return
  fi
  if [[ -n $4 ]]; then
    to=${4,,}
    if [[ ! $to =~ ^(double_vpn|onion_over_vpn|obfuscated|dedicated_ip|dedicated_server|standard_vpn_servers|p2p)$ ]]; then
      echo "The specified group does not exist."
      return
    fi
  fi
  if [[ $to == *p2p* ]]; then
    echo "P2P group is no longer available. All servers now support P2P."
  elif server_name "$2"; then
    server=$(server_line "$2" | usable)
    if [[ -z $server ]]; then
      echo "The specified server is not available at the moment or does not support your connection settings."
    # A dedicated IP server.
    elif [[ $server == *'{"id":9}'* ]]; then refusal "$what" Dedicated_IP
    fi
  elif [[ $to == dedicated_server && $PROTOCOL != nordlynx ]]; then
    echo "$what to Dedicated Server requires NordLynx protocol."
  elif [[ $to == dedicated_server && $PQ == enabled ]]; then
    echo "Post-quantum encryption is not compatible with Dedicated Server."
  elif [[ $to == dedicated_server ]]; then
    echo "Get a server that's exclusively yours. Enjoy your own IP with resources and speed reserved entirely for you. Use it with port forwarding to host services and access devices remotely. To get a personal dedicated server, continue in the browser: https://nordvpn.com/?trusted_pass_token=fake-pass&owner_id=nordvpn."
  elif [[ $to == dedicated_ip ]]; then
    echo "You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser: "
    echo "https://nordvpn.com/?trusted_pass_token=fake-pass&owner_id=nordvpn."
  elif lacks "$PROTOCOL" "$to"; then
    echo "The specified server is not available at the moment or does not support your connection settings."
  elif ! place "$2" "$3" "$4" >/dev/null; then
    [[ -n $4 ]] && place "$2" "$3" >/dev/null && echo "The specified server is not available at the moment or does not support your connection settings." && return
    echo "The specified server does not exist."
  fi
}

# The name `status` gives a group; none for the two it never names.
group_name() {
  case "${1,,}" in
    double_vpn) echo "Double VPN" ;;
    onion_over_vpn) echo "Onion Over VPN" ;;
    dedicated_ip) echo "Dedicated IP" ;;
    obfuscated) echo "Obfuscated" ;;
  esac
}

# The daemon's side of `connect` (country, city, group): refused at once, or
# `Connecting to` and then how it ended. The VPN that was up is down from the
# start; one that is refused leaves it up, with the refused group in `status`.
# The place "paused" is the end of a pause, which only the first command that
# sees it may start.
do_connect() {
  local id=$BASHPID why name host country city group end left limited="" protocol pq ech takes
  lock
  same_daemon
  [[ $1 == paused && $STATUS != paused ]] && exit 0
  if [[ $STATUS == connecting ]]; then
    echo "Connecting to NordVPN is already in progress."
    exit 0
  fi
  # Any connect ends a pause, before the daemon looks at the place.
  if [[ $STATUS == paused ]]; then STATUS=disconnected PAUSE_END=0; fi
  if [[ $LOGIN != yes ]]; then save; echo "You're not logged in."; exit 1; fi
  why=${CONNECT_FAIL:-$(refusal Connection "$1" "$2" "$3")}
  if [[ -n $why ]]; then
    [[ ${1,,} == p2p ]] || GROUP=$(group_name "${3:-$1}")
    save
    echo "$why"
    exit 1
  fi

  IFS='|' read -r name host country city group <<<"$(place "$1" "$2" "$3")"
  # The same place is another server of it; the name of a server is always that
  # one, also at the end of a pause.
  if [[ $1 != paused ]]; then BY_NAME=""; server_name "$1" && BY_NAME=1; fi
  [[ ( $1 == paused || $name == "$SERVER" ) && -z $BY_NAME ]] && other_server
  protocol=$PROTOCOL pq=$PQ ech=$(ech_now) takes=$CONNECT_SECONDS
  [[ -n $CONNECT_LIMIT ]] && (( CONNECTS >= CONNECT_LIMIT )) && limited=1
  # Over the limit NordWhisper says nothing: it gets nowhere.
  [[ -n $limited && $PROTOCOL == nordwhisper ]] && limited="" takes=1$CONNECT_TIMEOUT
  now; ms "$LOOKUP_SECONDS"
  STATUS=connecting CONNECT_ID=$id CHOSEN_AT=$((now + ms))
  forget
  save
  unlock
  if (( ms > 0 )); then
    nap "$LOOKUP_SECONDS"
    rm -f "$dir/cancel.$id"
  fi
  echo "Connecting to $name ($host.nordvpn.com)"

  local failed=""
  now; ms "$CONNECT_TIMEOUT"; end=$ms; ms "$takes"
  if (( ms > end )); then failed="We couldn't connect you to the VPN. Please check your internet connection and try again. If the issue persists, contact our customer support."
  else end=$ms; fi
  end=$((now + end))
  [[ -n $limited ]] && failed="Too many connection attempts. Wait a while before trying again. Retrying now can make the waiting period longer. If the issue persists, check our help guide for other possible causes: https://support.nordvpn.com/hc/en-us/articles/47181405478417-I-get-the-Session-Limit-Reached-error-on-NordVPN?utm_medium=app&utm_source=nordvpn-linux-cli&utm_campaign=ens_error-session_limit&nm=app&ns=nordvpn-linux-cli&nc=ens_error-session_limit."

  # Until the end, a cancel, or somebody else changed the state. A frozen
  # daemon does none of it before it wakes up.
  while :; do
    load
    same_daemon
    [[ $STATUS == connecting && $CONNECT_ID == "$id" ]] || break
    now
    [[ -z $FROZEN ]] && { [[ -e $dir/cancel.$id ]] || (( now >= end )); } && break
    left=$((end - now))
    (( left < 1 || left > 50 )) && left=50
    printf -v left '0.%03d' "$left"
    nap "$left"
  done
  lock
  same_daemon
  if [[ $STATUS != connecting || $CONNECT_ID != "$id" || -e $dir/cancel.$id ]]; then
    [[ $CONNECT_ID == "$id" && $STATUS == connecting ]] && { STATUS=disconnected; save; }
    rm -f "$dir/cancel.$id"
    echo "Connection to $name ($host.nordvpn.com) canceled."
    exit 0
  fi
  failed=${CONNECT_FAIL_LATE:-$failed}
  if [[ -n $failed ]]; then
    STATUS=disconnected
    save
    echo "$failed"
    exit 1
  fi
  STATUS=connected SERVER=$name HOST=$host.nordvpn.com COUNTRY=$country CITY=$city GROUP=$group IP=187.15.162.116
  CONNECTED_AT=$(date +%s) CONNECTS=$((CONNECTS + 1)) TUNNEL_PROTOCOL=$protocol TUNNEL_PQ=$pq TUNNEL_ECH=$ech
  save
  echo "You are connected to $SERVER ($HOST)!"
}

# The next server of the same place, in $name and $host.
other_server() {
  local n=${name##*#}
  host=${host%"$n"}$((n + 1)) name=${name%#*}#$((n + 1))
}

remember() { LAST_SERVER=$SERVER LAST_HOST=$HOST LAST_COUNTRY=$COUNTRY LAST_CITY=$CITY LAST_GROUP=$GROUP; }
forget() { SERVER="" HOST="" IP="" COUNTRY="" CITY="" GROUP=""; }

# A pause whose time is up: the daemon connects, once, to the place it left, on
# another server unless it was asked for by its name. In its last second `status` says Paused with no time.
settle() {
  [[ $STATUS == paused ]] && (( PAUSE_END < $(date +%s) )) || return
  (trap '' INT TERM HUP; do_connect paused) >/dev/null 2>&1 </dev/null &
  # The daemon needs no command to start: this one finds it done.
  while [[ $STATUS == paused ]]; do nap 0.01; load; done
}

clock() {
  local s=$1
  if (( s >= 3600 )); then printf '%02d:%02d:%02d\n' $((s / 3600)) $((s % 3600 / 60)) $((s % 60))
  else printf '%02d:%02d\n' $((s / 60)) $((s % 60)); fi
}

duration() {
  local s=$1 out=""
  (( s >= 3600 )) && out+="$((s / 3600)) hours "
  (( s % 3600 >= 60 )) && out+="$((s % 3600 / 60)) minutes "
  echo "$out$((s % 60)) seconds"
}

protocol_name() {
  case $1 in
    nordlynx) echo NordLynx ;; openvpn_udp) echo "OpenVPN (UDP)" ;; openvpn_tcp) echo "OpenVPN (TCP)" ;; nordwhisper) echo NordWhisper ;;
  esac
}

ech_now() { [[ -n $ECH_BLOCKED ]] && echo disabled || echo "$ECH"; }

do_disconnect() {
  lock
  same_daemon
  now
  if [[ $STATUS == connecting ]] && (( now < CHOSEN_AT )); then
    echo "You are not connected to NordVPN."
    exit 0
  fi
  unlock
  [[ -n $DISCONNECT_SECONDS ]] && nap "$DISCONNECT_SECONDS"
  network
  case $STATUS in
    paused) STATUS=disconnected PAUSE_END=0; save; echo "Pause canceled. You are disconnected from the VPN." ;;
    connected)
      STATUS=disconnected DISCONNECTS=$((DISCONNECTS + 1))
      forget
      save
      echo "You are disconnected from NordVPN."
      (( DISCONNECTS % 5 )) || echo "How satisfied are you with your VPN connection? Rate from 1 (very dissatisfied) to 5 (very satisfied). Type 'nordvpn rate [1-5]'" ;;
    *) echo "You are not connected to NordVPN." ;;
  esac
}

do_pause() {
  network
  if [[ $STATUS != connected ]]; then echo "You are not connected to the VPN."; exit 1; fi
  remember
  forget
  STATUS=paused PAUSE_END=$(($(date +%s) + $1))
  save
  echo "Connection paused for $2."
}

do_logout() {
  network
  LOGIN=no STATUS=disconnected PAUSE_END=0
  forget
  save
  if [[ $LOGIN_BY == token ]]; then
    echo "You are logged out. Your access token is still valid and can be used to log in again."
    echo "To revoke it: log in with the same token, then run \`nordvpn logout --revoke-token\`"
    echo "Manage tokens: https://my.nordaccount.com/dashboard/nordvpn/access-tokens"
  else
    echo "You're logged out."
  fi
}

# A switch held in variable $1 becomes $want: what it prints for a new value,
# and for the value it has.
set_switch() {
  local var=$1 done=$2 already=$3
  if [[ ${!var} == "$want" ]]; then
    # shellcheck disable=SC2059
    printf "$already\n" "$want"
    [[ $var == LAN ]] && exit 1
    exit 0
  fi
  printf -v "$var" '%s' "$want"
  save
  # shellcheck disable=SC2059
  printf "$done\n" "$want"
}

# A private or a link-local subnet: the daemon looks at the address only, not at
# the size.
private() { [[ $1 =~ ^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.) ]]; }

# LAN discovery deletes the private subnets from the allowlist.
drop_private_subnets() {
  local subnet kept=""
  for subnet in $SUBNETS; do
    private "$subnet" || kept+="${kept:+ }$subnet"
  done
  [[ $kept == "$SUBNETS" ]] && return
  SUBNETS=$kept
  echo "Turning on local network discovery will remove your private subnets from the allowlist."
}

# After a value is saved that the daemon does not wait with: the answer comes
# only when no connect runs any more. `reconnect`: a VPN that is up keeps the old
# value.
applied() {
  unlock
  network
  echo "$1"
  [[ $2 == reconnect && $STATUS == connected ]] && echo "You're connected to the VPN. Please reconnect to apply the setting."
  exit 0
}

# An IPv4 address with no leading zeros, as a number in $ip.
OCTET='(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])'
ipv4() {
  [[ $1 =~ ^$OCTET\.$OCTET\.$OCTET\.$OCTET$ ]] || return
  ip=$((BASH_REMATCH[1] << 24 | BASH_REMATCH[2] << 16 | BASH_REMATCH[3] << 8 | BASH_REMATCH[4]))
}

# `set dns <server>...` or `set dns off`. What it checks, it checks before it
# waits for a connect.
set_dns() {
  local servers="$*" server protection=""
  servers=${servers// /, }
  [[ $# == 1 && $want == disabled ]] && servers=""
  if [[ -n $servers ]] && (( $# > 3 )); then echo "You can add up to 3 DNS addresses only."; exit 1; fi
  lock
  same_daemon
  if [[ $(printf '%s\n' ${servers//,/} | sort) == "$(printf '%s\n' ${DNS//,/} | sort)" ]]; then
    echo "DNS is already set to ${servers:-disabled}."
    exit 1
  fi
  for server in ${servers//,/}; do
    ipv4 "$server" || { echo "The provided IP address is invalid."; exit 1; }
  done
  [[ -n $servers && $PROTECTION == enabled ]] && protection=1
  unlock
  network
  DNS=$servers
  [[ -n $protection ]] && PROTECTION=disabled
  save
  [[ -n $protection ]] && echo "Turning off Real-time protection"
  echo "DNS has been successfully set to '${DNS:-disabled}'."
}

# `set fwmark <hex>`: the client drops every 0 and x at the start and reads the
# rest as hex. The message repeats what was typed.
set_fwmark() {
  local typed=$1 mark=$1
  while [[ $mark == [0x]* ]]; do mark=${mark:1}; done
  if [[ ! $mark =~ ^[0-9a-fA-F]+$ ]]; then echo "Strconv.ParseUint: parsing \"$mark\": invalid syntax."; exit 1; fi
  if (( ${#mark} > 8 )); then echo "Strconv.ParseUint: parsing \"$mark\": value out of range."; exit 1; fi
  lock
  same_daemon
  if [[ $FWMARK == "0x${mark,,}" ]]; then echo "Firewall Mark is already set to '$typed'."; exit 0; fi
  FWMARK=0x${mark,,}
  save
  echo "Restart the daemon to apply this setting."
  echo "Firewall Mark has been successfully set to '$typed'."
}

# The ports of PORTS, one by one: bits[port] is 1 for UDP, 2 for TCP, 3 for both.
read_ports() {
  local entry range bit n
  bits=()
  for entry in $PORTS; do
    range=${entry%/*} bit=3
    [[ $entry == */UDP ]] && bit=1
    [[ $entry == */TCP ]] && bit=2
    for ((n = ${range%-*}; n <= ${range#*-}; n++)); do bits[n]=$((bits[n] | bit)); done
  done
}

# And back, in $ports: neighbours with the same protocols are one range.
join_ports() {
  local n from="" to="" bit=0 names=("" /UDP /TCP "")
  ports=""
  for n in "${!bits[@]}" ""; do
    [[ -n $n && $n == $((to + 1)) && ${bits[n]} == "$bit" ]] && { to=$n; continue; }
    if [[ -n $from ]]; then
      [[ $from == "$to" ]] || from+=-$to
      ports+="${ports:+ }$from${names[bit]}"
    fi
    [[ -n $n ]] && from=$n to=$n bit=${bits[n]}
  done
}

# The lines of `settings`, padded to the longest port.
print_ports() {
  local entry range last=${PORTS##* } width protocol
  last=${last%/*} last=${last#*-} width=${#last}
  echo "Allowlisted ports:"
  for entry in $PORTS; do
    range=${entry%/*} protocol="UDP|TCP"
    [[ $entry == */* ]] && protocol=${entry#*/}
    if [[ $range == *-* ]]; then printf '  %*d - %*d (%s)\n' "$width" "${range%-*}" "$width" "${range#*-}" "$protocol"
    else printf '  %*d (%s)\n' $((width * 2 + 3)) "$range" "$protocol"; fi
  done
}

# An IPv4 range `<address>/<bits>`: the length in $size, the network in $net.
subnet_of() {
  [[ $1 =~ ^([0-9.]+)/(3[0-2]|[12]?[0-9])$ ]] || return
  size=${BASH_REMATCH[2]}
  ipv4 "${BASH_REMATCH[1]}" || return
  net=$((ip & 0xffffffff << (32 - size) & 0xffffffff))
}

# Splits the allowlist by the range $1: $covered are the subnets inside it, $rest
# the others, and $around is set when one of those holds it.
overlaps() {
  local subnet mine of
  covered="" rest="" around=""
  subnet_of "$1" || return
  mine=$size of=$net
  for subnet in $SUBNETS; do
    subnet_of "$subnet"
    if (( mine < size && (net & 0xffffffff << (32 - mine) & 0xffffffff) == of )); then covered+="${covered:+ }$subnet"; continue; fi
    (( mine >= size && (of & 0xffffffff << (32 - size) & 0xffffffff) == net )) && around=1
    rest+="${rest:+ }$subnet"
  done
}

# The question of `allowlist add subnet`, for a range the daemon would take.
# Only n is a no; the end of stdin is a yes.
ask_overlap() {
  [[ " $SUBNETS " == *" $1 "* ]] && return
  [[ $LAN == enabled ]] && private "$1" && return
  overlaps "$1"
  [[ -n $covered ]] || return
  printf "The range you are trying to add includes previously allowed subnets. To prevent conflicts, we'll delete the redundant ones. Do you want to remove overlapping subnets? [Y/n]"
  local answer=""
  read -r -n1 answer
  [[ $answer == [nN] ]] && exit 0
}

# The daemon's side of `allowlist`: add|remove port|ports|subnet|all <value>...
# The new list is made when the command comes and saved whole after the wait for
# a connect, so of two that wait together one is lost, as in the real daemon.
do_allowlist() {
  local op=$1 what=$2 usage="nordvpn allowlist $1 $2" want=3 from to name be="has been" is=is n list said=""
  shift 2
  [[ -n $SET_SECONDS ]] && nap "$SET_SECONDS"
  if [[ -n $SET_FAIL ]]; then echo "$SET_FAIL"; exit 1; fi
  count() { echo "The command you entered has an incorrect number of arguments. Run '$usage --help' to view available options."; exit 1; }
  invalid() { echo "The command you entered is not valid. Run '$usage --help' to view available options."; exit 1; }
  lock
  same_daemon
  list=$SUBNETS ports=$PORTS
  case $what in
    all)
      list="" ports=""
      said="All ports and subnets have been deleted from the allowlist." ;;
    subnet)
      [[ $# == 1 ]] || count
      if subnet_of "$1" && [[ $LAN == enabled ]] && private "$1"; then
        [[ $op == remove ]] && exit 0
        echo "Allowlisting a private subnet is not available while local network discovery is turned on."
        exit 1
      fi
      subnet_of "$1" || invalid
      if [[ $op == remove ]]; then
        [[ " $list " == *" $1 "* ]] || { echo "Subnet $1 is not on the allowlist."; exit 1; }
        list=" $list " list=${list/ $1 / } list=${list# } list=${list% }
        said="Subnet $1 has been deleted from the allowlist."
      else
        n=$size
        overlaps "$1"
        [[ -n $around ]] && { echo "Subnet $1 is already on the allowlist."; exit 1; }
        list="$rest${rest:+ }$1"
        (( n <= 8 )) && said="Adding this subnet range may be unsafe. The subnet range you entered is too large and may allow unprotected traffic to enter or leave your device."$'\n'
        said+="Subnet $1 has been successfully added to the allowlist."
      fi ;;
    port|ports)
      n=1
      [[ $what == ports ]] && n=2
      [[ $# == "$n" || ( $# == $((n + 2)) && ${*:n+1:1} == protocol ) ]] || count
      from=$1 to=${*:n:1}
      [[ $from =~ ^[0-9]{1,18}$ && $to =~ ^[0-9]{1,18}$ ]] || invalid
      from=$((10#$from)) to=$((10#$to))
      if (( $# > n )); then
        case ${*:n+2:1} in UDP) want=1 ;; TCP) want=2 ;; *) invalid ;; esac
      fi
      name="Port $from"
      [[ $what == ports ]] && name="Ports $from - $to" be="have been" is=are
      if (( from < 1 || to > 65535 || to < from )); then echo "$name value is out of range [1 - 65535]."; exit 1; fi
      case $want in 1) name+=" (UDP)" ;; 2) name+=" (TCP)" ;; 3) name+=" (UDP|TCP)" ;; esac
      read_ports
      if [[ $op == add ]]; then
        [[ $what == port ]] && (( bits[from] & want )) && { echo "$name is already on the allowlist."; exit 1; }
        for ((n = from; n <= to; n++)); do bits[n]=$((bits[n] | want)); done
        said="$name $be successfully added to the allowlist."
      else
        for ((n = from; n <= to; n++)); do
          (( (bits[n] & want) == want )) || { echo "$name $is not on the allowlist."; exit 1; }
          (( bits[n] &= ~want )) || unset "bits[n]"
        done
        said="$name $be deleted from the allowlist."
      fi
      join_ports ;;
  esac
  unlock
  network
  PORTS=$ports SUBNETS=$list
  save
  echo "$said"
}

# The daemon's side of `set`: do_set <name> <value> [<more>].
do_set() {
  local name=$1 value=$2 want="" to why group=""
  [[ -n $SET_SECONDS ]] && nap "$SET_SECONDS"
  if [[ -n $SET_FAIL ]]; then echo "$SET_FAIL"; exit 1; fi
  case ${value,,} in
    1|true|enable|enabled|on) want=enabled ;;
    0|false|disable|disabled|off) want=disabled ;;
  esac
  case $name in
    protocol|technology) [[ ${value,,} =~ ^(nordlynx|openvpn_udp|openvpn_tcp|nordwhisper)$ ]] && want=${value,,} || want="" ;;
    defaults) want=defaults ;;
    dns|fwmark) ;;
    killswitch|autoconnect|lan-discovery|protection|threatprotectionlite|tplite|post-quantum|pq|notify|tray|firewall|routing|arp-ignore|ech|analytics) ;;
    *) want="" ;;
  esac
  if [[ ( $# -gt 2 && ! $name =~ ^(autoconnect|dns)$ ) || ( $# == 1 && ! $name =~ ^(defaults|analytics)$ ) ]]; then
    echo "The command you entered has an incorrect number of arguments. Run 'nordvpn set $name --help' to view available options."
    exit 1
  fi
  case $name in
    dns) set_dns "${@:2}"; exit 0 ;;
    fwmark) set_fwmark "$value"; exit 0 ;;
  esac
  if [[ -z $want ]]; then
    echo "The command you entered is not valid. Run 'nordvpn set $name --help' to view available options."
    exit 1
  fi
  lock
  same_daemon
  # The daemon looks at these before it waits, so two that wait together both
  # succeed, although each is refused after the other.
  case $name in
    killswitch) [[ $FIREWALL == enabled ]] || { echo "Firewall must be enabled to use 'Kill Switch'."; exit 0; } ;;
    firewall) [[ $want == disabled && $FIREWALL == enabled && $KILLSWITCH == enabled ]] && { echo "Firewall is currently used by Kill Switch. Disable it first."; exit 0; } ;;
  esac
  case $name in
    killswitch|lan-discovery|protection|threatprotectionlite|tplite|defaults|firewall|arp-ignore) unlock; network ;;
  esac
  case $name in
    killswitch)
      set_switch KILLSWITCH "Kill Switch has been successfully set to '%s'." "Kill Switch is already set to '%s'." ;;
    firewall)
      set_switch FIREWALL "Firewall has been successfully set to '%s'." "Firewall is already set to '%s'." ;;
    routing)
      if [[ $ROUTING == "$want" ]]; then echo "Routing is already set to '$want'."; exit 0; fi
      ROUTING=$want
      save
      applied "Routing has been successfully set to '$want'." ;;
    arp-ignore)
      [[ $want == disabled && $ARP_IGNORE != disabled ]] && echo "You’ve turned off arp-ignore. This is an advanced privacy setting and should only be off if your network setup requires ARP responses."
      set_switch ARP_IGNORE "ARP ignore set to '%s' successfully." "ARP ignore is already set to '%s'." ;;
    ech)
      if [[ $PROTOCOL != nordwhisper ]]; then echo "ECH is only available for the NordWhisper protocol. To turn it on, switch to NordWhisper first."; exit 1; fi
      if [[ -n $ECH_BLOCKED ]]; then echo "ECH is currently unavailable for all connections."; exit 1; fi
      if [[ $ECH == "$want" ]]; then echo "ECH is already set to '$want'."; exit 0; fi
      ECH=$want
      save
      applied "ECH has been successfully set to '$want'." reconnect ;;
    lan-discovery)
      [[ $want == enabled && $LAN != enabled ]] && drop_private_subnets
      set_switch LAN "LAN Discovery has been successfully set to '%s'." "LAN discovery is already set to %s." ;;
    protection|threatprotectionlite|tplite)
      if [[ $want == enabled && $PROTECTION != enabled && -n $DNS ]]; then DNS=""; echo "Disabling DNS."; fi
      set_switch PROTECTION "Real-time protection has been successfully set to '%s'." "Real-time protection is already set to \`%s\`." ;;
    notify) set_switch NOTIFY "Notifications are set to '%s' successfully." "Notifications are already set to '%s'." ;;
    tray) set_switch TRAY "Tray set to '%s' successfully." "Tray is already set to '%s'." ;;
    analytics) set_switch CONSENT "Analytics has been successfully set to '%s'." "Analytics is already set to '%s'." ;;
    autoconnect)
      if [[ $3 == --group ]]; then group=$4; set -- "$1" "$2" "$5" "$6"; fi
      if [[ $LOGIN != yes ]] && ! { [[ $want == enabled ]] && server_name "$3"; }; then echo "You're not logged in."; exit 1; fi
      if [[ $want == disabled ]]; then
        set_switch AUTOCONNECT "Auto-connect has been successfully set to '%s'." "Auto-connect is already set to '%s'."
        exit 0
      fi
      why=$(refusal Auto-connect "$3" "$4" "$group")
      if [[ -n $why ]]; then echo "$why"; exit 1; fi
      AUTOCONNECT=enabled AUTOCONNECT_PLACE="$3${4:+ $4}" AUTOCONNECT_GROUP=$group
      save
      echo "Auto-connect has been successfully set to 'enabled'." ;;
    post-quantum|pq)
      if [[ $PROTOCOL != nordlynx && $want == enabled ]]; then
        echo "Post-quantum encryption is not compatible with $(protocol_name "$PROTOCOL"). Switch to NordLynx to use this encryption."
        exit 1
      fi
      if [[ $PROTOCOL != nordlynx || $PQ == "$want" ]]; then echo "Post-quantum VPN is already set to '$want'."; exit 0; fi
      PQ=$want
      save
      applied "Post-quantum VPN has been successfully set to '$want'." reconnect ;;
    protocol|technology)
      to=$(protocol_name "$want")
      if [[ $PROTOCOL == "$want" ]]; then echo "VPN Protocol is already set to '$to'."; exit 0; fi
      if [[ $PROTOCOL == nordlynx && $PQ == enabled ]]; then
        echo "This setting is not compatible with post-quantum encryption. To use $to, turn off post-quantum encryption first."
        exit 1
      fi
      if [[ $AUTOCONNECT == enabled ]] && lacks "$want" "${AUTOCONNECT_GROUP:-$AUTOCONNECT_PLACE}"; then
        echo "$to is not available with your current auto-connect settings. Set auto-connect to a different location or turn it off, then try again."
        exit 1
      fi
      PROTOCOL=$want
      save
      applied "VPN Protocol has been successfully set to '$to'." reconnect ;;
    defaults)
      # Drops the VPN; Kill Switch, the sign-in and the consent stay
      # (docs/nordvpn-cli.md).
      STATUS=disconnected PAUSE_END=0
      forget
      PROTOCOL=nordlynx FIREWALL=enabled AUTOCONNECT=disabled AUTOCONNECT_PLACE="" AUTOCONNECT_GROUP="" LAN=disabled PORTS="" SUBNETS="" PROTECTION=disabled DNS="" PQ=enabled NOTIFY=enabled TRAY=enabled
      FWMARK=0xe1f1 ROUTING=enabled ARP_IGNORE=enabled ECH=enabled
      save
      echo "Settings were successfully restored to defaults." ;;
  esac
}

# The consent question every `login` asks first while consent is
# undefined. The answer is the first character of stdin.
ask_consent() {
  [[ $CONSENT == undefined ]] || return 0
  cat <<'TEXT'
Before you log in, choose whether to help improve NordVPN.

NordVPN can collect limited app performance data, such as app stability and feature usage information. This helps us find issues faster and improve the Linux app.

This does not include your browsing activity. Your VPN traffic remains private regardless of your choice.

Privacy Policy: https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli&utm_campaign=settings_account-privacy_policy&nm=app&ns=nordvpn-linux-cli&nc=settings-privacy_policy

Allow limited app performance data collection?
  y - Yes, share limited app performance data
  n - No, send only the essential data, required for the app to work

TEXT
  local tries answer want
  for ((tries = 0; tries < 2000; tries++)); do
    printf 'Your choice: [y/n]'
    answer=""
    read -r -n1 answer
    case $answer in
      y|Y) want=enabled ;;
      n|N) want=disabled ;;
      *) echo "Invalid response. Please answer with yes/no."; continue ;;
    esac
    # The state may have changed while the question waited.
    lock
    CONSENT=$want
    save
    unlock
    echo "Analytics has been successfully set to '$CONSENT'."
    return 0
  done
  exit 124
}

welcome() {
  echo "Welcome to NordVPN! You can now connect to the VPN by using 'nordvpn connect'."
  echo
  echo "NOTE: By default, all users who are members of the 'nordvpn' group have permission to control the NordVPN application."
  echo "To limit access exclusively to the root user, remove all users from the 'nordvpn' group."
}

# `login --callback <link>`: an exchange token from browser-continue signs in
# once.
login_callback() {
  local link=$1 token=""
  [[ -z $link ]] && { echo "Expected a url."; exit 1; }
  [[ $link != nordvpn://* ]] && { echo "Expected a url with nordvpn scheme."; exit 1; }
  [[ $link =~ [?\&]exchange_token=([^&]*) ]] && token=${BASH_REMATCH[1]}
  if [[ -z $token ]]; then
    echo "The exchange token is missing. Please try logging in again. If the issue persists, contact our customer support."
    exit 1
  fi
  if [[ " $EXCHANGE_TOKENS " != *" $token "* ]]; then
    echo "[Code 905159] Invalid exchange token: Bad Request."
    exit 1
  fi
  EXCHANGE_TOKENS=" $EXCHANGE_TOKENS "
  EXCHANGE_TOKENS=${EXCHANGE_TOKENS/ $token / }
  LOGIN=yes LOGIN_BY=browser
  save
  welcome
}

# `login --token <token>`: spaces around the token are trimmed. With no token
# the client asks for it in a terminal and shows nothing of the answer. As with
# the real one, the terminal's own echo is on until `read` turns it off.
login_token() {
  local token=$1
  if [[ -z $token && -t 0 ]]; then
    printf 'Enter access token: '
    # The end of stdin does not end the real prompt.
    until IFS= read -rs token || [[ -n $token ]]; do nap 0.1; done
    echo
    [[ -n $token ]] || token=" "
  fi
  if [[ -z $token ]]; then
    echo "We couldn't prompt for a login token, because the command is not running in a terminal. For non-interactive mode, provide the token as an argument using the 'nordvpn login --token <TOKEN>' command."
    exit 1
  fi
  token=${token#"${token%%[![:space:]]*}"}
  token=${token%"${token##*[![:space:]]}"}
  [[ -z $token ]] && { echo "Token parameter value is missing."; exit 1; }
  [[ -n $LOGIN_SECONDS ]] && nap "$LOGIN_SECONDS"
  if [[ $token == *[[:space:]]* || " $VALID_TOKENS " != *" $token "* ]]; then
    echo "We couldn't log you in - the access token is not valid. Please check if you've entered the token correctly. If the issue persists, contact our customer support."
    exit 1
  fi
  LOGIN=yes LOGIN_BY=token
  save
  welcome
}

if [[ $1 == browser-continue ]]; then
  load
  if [[ -z $ATTEMPT ]]; then
    echo "fake-nordvpn: no login ran, so there is no attempt to continue" >&2
    exit 1
  fi
  token=$(</proc/sys/kernel/random/uuid)
  token=${token//-/}
  EXCHANGE_TOKENS="$EXCHANGE_TOKENS $token"
  save
  echo "nordvpn://login?action=login&exchange_token=$token&status=done"
  exit 0
fi

if [[ $1 == init ]]; then
  mkdir -p "$dir"
  # What still runs on the state before (a connect, a command that waits) must
  # not land in this one: stop every fake call on this folder. One grep looks at
  # all processes; one for each took 1.6 s.
  mapfile -t running < <(grep -lsaF fake-nordvpn /proc/[0-9]*/cmdline)
  if (( ${#running[@]} )); then
    grep -lszxF -- "FAKE_NORDVPN_DIR=$dir" "${running[@]/%cmdline/environ}" | while IFS=/ read -r _ _ pid _; do
      [[ $pid == "$$" || $pid == "$PPID" || $pid == "$BASHPID" ]] || kill -KILL "$pid" 2>/dev/null
    done
  fi
  lock
  rm -f "$dir"/cancel.*
  defaults
  preset=$2
  shift 2
  case $preset in
    connected) STATUS=connected SERVER="Poland #282" HOST=pl282.nordvpn.com IP=187.15.162.116 COUNTRY=Poland CITY=Warsaw CONNECTED_AT=$(($(date +%s) - 12358)) ;;
    double) STATUS=connected SERVER="United Kingdom - Netherlands #10" HOST=uk-nl10.nordvpn.com IP=109.70.150.97 COUNTRY=Netherlands CITY=Amsterdam GROUP="Double VPN" CONNECTED_AT=$(($(date +%s) - 723)) ;;
    connecting) STATUS=connecting ;;
    paused) STATUS=paused PAUSE_END=$(($(date +%s) + 272)) LAST_SERVER="Poland #282" LAST_HOST=pl282.nordvpn.com LAST_COUNTRY=Poland LAST_CITY=Warsaw ;;
    signed-out) LOGIN=no ;;
    consent) LOGIN=no CONSENT=undefined ;;
    daemon-down) PROBLEM=daemon ;;
    no-access) PROBLEM=access ;;
    blocked) KILLSWITCH=enabled ;;
    off) ;;
    *) echo "fake-nordvpn: unknown preset '$preset'" >&2; exit 2 ;;
  esac
  for assignment in "$@"; do
    printf -v "${assignment%%=*}" '%s' "${assignment#*=}"
  done
  [[ -n $PAUSE_LEFT ]] && PAUSE_END=$(($(date +%s) + PAUSE_LEFT))
  TUNNEL_PROTOCOL=${TUNNEL_PROTOCOL:-$PROTOCOL} TUNNEL_PQ=${TUNNEL_PQ:-$PQ} TUNNEL_ECH=${TUNNEL_ECH:-$(ech_now)}
  save
  : >"$dir/calls"
  : >"$dir/parents"
  exit 0
fi

if [[ $1 == restart || $1 == crash ]]; then
  if [[ $1 == restart ]]; then down=access seconds=${2:-0.7}; else down=daemon seconds=${2:-5.2}; fi
  lock
  now; ms "$seconds"
  STARTS=$((STARTS + 1)) DOWN=$down DOWN_UNTIL=$((now + ms)) FROZEN="" STATUS=disconnected PAUSE_END=0 DISCONNECTS=0
  forget
  save
  unlock
  if [[ $AUTOCONNECT == enabled && $LOGIN == yes ]]; then
    starts=$STARTS
    read -r country city <<<"$AUTOCONNECT_PLACE"
    (trap '' INT TERM HUP; nap "$seconds"; do_connect "$country" "$city" "$AUTOCONNECT_GROUP") >/dev/null 2>&1 </dev/null &
  fi
  exit 0
fi

echo "nordvpn $*" >>"$dir/calls"
# What started this call, so a case can tell an argument list from a shell line.
cat "/proc/$PPID/comm" >>"$dir/parents" 2>/dev/null
load

# Every command asks the daemon for a sign of life first. While it is frozen
# there is none, so a command given up here changes nothing.
if [[ -n $FROZEN ]]; then
  now; ms "$FROZEN_SECONDS"
  give_up=$((now + ms))
  while [[ -n $FROZEN ]]; do
    if (( now >= give_up )); then echo "We couldn't reach System Daemon."; exit 1; fi
    nap 0.05
    load
    now
  done
fi
now
(( now < DOWN_UNTIL )) && PROBLEM=$DOWN
case $PROBLEM in
  daemon)
    echo "Couldn't find /run/nordvpn/nordvpnd.sock. To fix the issue, you may need to reinstall the app."
    echo "The NordVPN background service isn't running."
    exit 1 ;;
  access)
    echo "Permission denied. Please grant necessary permissions before using the application by executing the following commands:"
    exit 1 ;;
esac
if [[ -n $FLOOD && $1 == "$FLOOD" ]]; then
  printf '%01000000d' 0
  [[ -n $FLOOD_RC ]] && exit "$FLOOD_RC"
  nap 999
fi
starts=$STARTS
if [[ -n $LATEST && -t 1 ]]; then
  echo "NordVPN $LATEST is available."
  echo "See what's changed: https://github.com/NordSecurity/nordvpn-linux/releases"
fi

settle
case "$1" in
  status)
    echo "Status: ${STATUS^}"
    if [[ $STATUS == paused ]]; then
      left=$((PAUSE_END - $(date +%s)))
      (( left > 0 )) && echo "Pause time left: $(clock "$left")"
    fi
    if [[ $STATUS == connected ]]; then
      echo "Server: $SERVER"
      [[ -n $HOST ]] && echo "Hostname: $HOST"
      [[ -z $NO_IP ]] && echo "IP: $IP"
      if [[ -z $NO_COUNTRY ]]; then
        echo "Country: $COUNTRY"
        echo "City: $CITY"
      fi
      [[ -n $GROUP ]] && echo "Group: $GROUP"
      echo "Protocol: $(protocol_name "$TUNNEL_PROTOCOL")"
      [[ $TUNNEL_PROTOCOL == nordlynx ]] || TUNNEL_PQ=disabled
      echo "Post-quantum VPN: ${TUNNEL_PQ^}"
      [[ $TUNNEL_PROTOCOL == nordwhisper ]] && echo "ECH: ${TUNNEL_ECH^}"
      echo "Transfer: 1.81 GiB received, 3.26 GiB sent"
      echo "Uptime: $(duration $(($(date +%s) - CONNECTED_AT)))"
    fi ;;
  connect|c)
    trap cancel INT
    if [[ $2 == --group ]]; then daemon do_connect "$4" "$5" "$3"
    else daemon do_connect "$2" "$3"; fi ;;
  disconnect|d) daemon do_disconnect ;;
  pause)
    case $2 in 5m) s=300 ;; 15m) s=900 ;; 30m) s=1800 ;; 1h) s=3600 ;; 24h) s=86400 ;;
      *)
        echo "Provide a <duration> argument to specify how long you want to pause your connection."
        echo "Available durations are 5m, 15m, 30m, 1h, and 24h. For example: nordvpn pause 15m."
        exit 1 ;;
    esac
    daemon do_pause "$s" "$2" ;;
  set) daemon do_set "${@:2}" ;;
  allowlist)
    if [[ ! "$2 $3" =~ ^((add|remove)\ (port|ports|subnet)|remove\ all)$ ]]; then
      echo "fake-nordvpn: 'nordvpn $*' is not faked."
      exit 1
    fi
    [[ "$2 $3 $#" == "add subnet 4" && -z $SET_FAIL ]] && ask_overlap "$4"
    daemon do_allowlist "${@:2}" ;;
  settings)
    echo "Protocol: $(protocol_name "$PROTOCOL")"
    echo "Firewall: $FIREWALL"
    [[ -n $SETTINGS_FAIL ]] && exit 1
    echo "Firewall Mark: $FWMARK"
    echo "Routing: $ROUTING"
    echo "User Consent: $CONSENT"
    echo "Kill Switch: $KILLSWITCH"
    echo "Real-time protection: $PROTECTION"
    echo "Notify: $NOTIFY"
    echo "Tray: $TRAY"
    echo "Auto-connect: $AUTOCONNECT"
    echo "Meshnet: disabled"
    echo "DNS: ${DNS:-disabled}"
    echo "LAN Discovery: $LAN"
    [[ $PROTOCOL == nordlynx ]] && echo "Post-quantum VPN: $PQ"
    [[ $PROTOCOL == nordwhisper ]] && echo "ECH: $(ech_now)"
    echo "ARP Ignore: $ARP_IGNORE"
    [[ -n $PORTS ]] && print_ports
    # shellcheck disable=SC2086
    [[ -n $SUBNETS ]] && { echo "Allowlisted subnets:"; printf '\t%s\n' $SUBNETS; } ;;
  groups)
    [[ -n $GROUPS_FAIL ]] && { echo "Something went wrong."; exit 1; }
    # shellcheck disable=SC2046
    printf '%s\n' ${GROUP_LIST:-$(groups_of "$PROTOCOL")} ;;
  account)
    [[ -n $ACCOUNT_SECONDS ]] && nap "$ACCOUNT_SECONDS"
    if [[ $LOGIN != yes ]]; then echo "You're not logged in."; exit 1; fi
    [[ -n $ACCOUNT_FAIL ]] && { echo "$ACCOUNT_FAIL"; exit 1; }
    echo "Account information"
    if [[ -n $EMAIL_SPLIT ]]; then
      printf 'Email address: %s' "${EMAIL:0:EMAIL_SPLIT}"
      nap 0.1
      echo "${EMAIL:EMAIL_SPLIT}"
    elif [[ -n $EMAIL ]]; then echo "Email address: $EMAIL"
    fi
    [[ -n $CREATED ]] && echo "Account created: $CREATED"
    [[ -n $SUBSCRIPTION ]] && echo "Subscription: $SUBSCRIPTION"
    [[ -n $DEDICATED_IP ]] && echo "Dedicated IP: $DEDICATED_IP"
    [[ -n $DEDICATED_SERVER ]] && echo "Dedicated Server: $DEDICATED_SERVER"
    [[ -n $MFA ]] && echo "Multi-factor authentication (MFA): $MFA"
    echo
    echo "Terms of Service - https://my.nordaccount.com/legal/terms-of-service/?utm_medium=app&utm_source=nordvpn-linux-cli"
    echo "Auto-renewal terms - https://my.nordaccount.com/legal/terms-of-service/subscription/?utm_medium=app&utm_source=nordvpn-linux-cli"
    echo "Privacy Policy - https://my.nordaccount.com/legal/privacy-policy/?utm_medium=app&utm_source=nordvpn-linux-cli" ;;
  countries)
    [[ -n $COUNTRIES_FAIL ]] && { echo "Something went wrong."; exit 1; }
    printf '%s\n' Germany Lao_Peoples_Democratic_Republic Netherlands Poland Sweden United_Kingdom United_States ;;
  logout)
    if [[ $LOGIN != yes ]]; then echo "You're not logged in."; exit 1; fi
    if [[ -n $LOGOUT_FAIL ]]; then STATUS=disconnected PAUSE_END=0; forget; save; echo "$LOGOUT_FAIL"; exit 1; fi
    daemon do_logout ;;
  login)
    # Consent comes before every other check, then the sign-in.
    ask_consent
    [[ -n $LOGIN_FAIL ]] && { echo "$LOGIN_FAIL"; exit 1; }
    if [[ $LOGIN == yes ]]; then echo "You're already logged in."; exit 1; fi
    if [[ $2 == --callback ]]; then login_callback "$3"; exit 0; fi
    if [[ $2 == --token ]]; then login_token "$3"; exit 0; fi
    ATTEMPT=$(</proc/sys/kernel/random/uuid)
    save
    echo "Continue in the browser: https://api.nordvpn.com/v1/users/oauth/login-redirect?attempt=$ATTEMPT" ;;
  *)
    echo "fake-nordvpn: 'nordvpn $*' is not faked."
    exit 1 ;;
esac
# A line that was left out must not be the command's exit code.
exit 0
