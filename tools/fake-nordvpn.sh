#!/bin/bash
# A stand-in for `nordvpn` that prints what nordvpn-linux 6.1.1 prints and
# keeps its state between calls, so the sandbox (tools/look-panel.sh,
# tests/integration/run.sh) can connect, pause and change settings without the
# real client. The texts and exit codes are those of research #55.
#
#   fake-nordvpn.sh init <preset> [VAR=value...]   start a state
#   fake-nordvpn.sh <nordvpn arguments...>          what `nordvpn` does
#
# The state lives in $FAKE_NORDVPN_DIR/state, a file of shell variables;
# every call is added to $FAKE_NORDVPN_DIR/calls, one line each, and to
# $FAKE_NORDVPN_LOG when set, which no case clears (the client coverage).
# Presets: connected (Warsaw, Poland #282), double (Double VPN, United
# Kingdom to Netherlands #10), off, connecting, paused, signed-out,
# daemon-down, no-access, blocked (off with Kill Switch on).
# Variables a case may set after the preset:
#   CONNECT_SECONDS  how long a connect takes (default 0.2 s)
#   CONNECT_FAIL     the error a connect prints, exit 1
#   GROUPS_FAIL      1: `groups` exits 1
#   COUNTRIES_FAIL   1: `countries` exits 1
#   SET_FAIL         the error every `set` prints, exit 1
#   NO_IP, NO_COUNTRY 1: status leaves out that line
#   PAUSE_LEFT       seconds of pause left (paused preset)
#   SUBSCRIPTION     the text after `Subscription:`, or "" for no line
#   GROUP_LIST       the groups `groups` prints, space separated, over the real lists
#   STATUS_HANG      1: `status` hangs
#   SET_SECONDS      how long a `set` takes (default at once)

# A SIGINT before a connect starts cancels nothing and changes nothing.
trap 'exit 0' INT
dir=${FAKE_NORDVPN_DIR:?FAKE_NORDVPN_DIR is not set}
state_file=$dir/state

defaults() {
  STATUS=disconnected SERVER="" HOST="" IP="" COUNTRY="" CITY="" GROUP="" PAUSE_END=0 PAUSE_LEFT=""
  LAST_SERVER="" LAST_HOST="" LAST_COUNTRY="" LAST_CITY="" LAST_GROUP="" CONNECTED_AT=0
  PROTOCOL=nordlynx KILLSWITCH=disabled AUTOCONNECT=disabled LAN=enabled PROTECTION=disabled PQ=disabled NOTIFY=disabled TRAY=disabled
  LOGIN=yes PROBLEM="" SUBSCRIPTION="Active until Aug 14, 2027"
  CONNECT_SECONDS=0.2 CONNECT_FAIL="" GROUPS_FAIL="" SET_FAIL="" COUNTRIES_FAIL="" NO_IP="" NO_COUNTRY="" GROUP_LIST="" STATUS_HANG="" SET_SECONDS=""
}

save() {
  local v
  {
    for v in STATUS SERVER HOST IP COUNTRY CITY GROUP PAUSE_END PAUSE_LEFT LAST_SERVER LAST_HOST LAST_COUNTRY LAST_CITY LAST_GROUP CONNECTED_AT \
      PROTOCOL KILLSWITCH AUTOCONNECT LAN PROTECTION PQ NOTIFY TRAY LOGIN PROBLEM SUBSCRIPTION \
      CONNECT_SECONDS CONNECT_FAIL GROUPS_FAIL SET_FAIL COUNTRIES_FAIL NO_IP NO_COUNTRY GROUP_LIST STATUS_HANG SET_SECONDS; do
      printf '%s=%q\n' "$v" "${!v}"
    done
  } >"$state_file.$$" && mv "$state_file.$$" "$state_file"
}

load() {
  defaults
  # shellcheck source=/dev/null
  [[ -f $state_file ]] && source "$state_file"
}

# The server a place lands on: server name, host, country, city, group.
place() {
  local a=${1,,} b=${2,,}
  case "$a" in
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
    dedicated_server) echo "Poland #318|pl318|Poland|Warsaw|" ;;
    *) return 1 ;;
  esac
}

connect() {
  if [[ $STATUS == connecting ]]; then
    echo "Connecting to NordVPN is already in progress."
    exit 0
  fi
  local a=${1,,}
  if [[ $a == *p2p* ]]; then
    echo "P2P group is no longer available. All servers now support P2P."
    exit 1
  fi
  local fail=$CONNECT_FAIL
  if [[ -z $fail ]]; then
    case "$a" in
      dedicated_ip) fail="You don’t have a dedicated IP subscription. To get a personal IP address, continue in the browser: https://nordvpn.com/" ;;
      double_vpn|onion_over_vpn) [[ $PROTOCOL == nordwhisper ]] && fail="The specified server is not available at the moment or does not support your connection settings." ;;
      obfuscated) [[ $PROTOCOL != nordwhisper ]] && fail="The specified server is not available at the moment or does not support your connection settings." ;;
      dedicated_server) [[ $PQ == enabled || $PROTOCOL != nordlynx ]] && fail="The specified server is not available at the moment or does not support your connection settings." ;;
    esac
  fi
  local found
  if [[ -z $fail ]] && ! found=$(place "$1" "$2"); then
    fail="The specified server does not exist."
  fi
  # The client refuses a place it cannot reach before it starts connecting.
  if [[ -n $fail ]]; then
    echo "$fail"
    exit 1
  fi
  local before name=${found%%|*}
  before=$(cat "$state_file")
  # SIGINT cancels, as the CLI does: the state goes back to what it was.
  trap 'printf "%s\n" "$before" >"$state_file"; [[ -n ${FAKE_NORDVPN_LOG:-} ]] && echo "nordvpn connect: SIGINT" >>"$FAKE_NORDVPN_LOG"; echo "Connection to $name canceled."; exit 0' INT
  STATUS=connecting PAUSE_END=0
  save
  echo "Connecting to $name"
  sleep "$CONNECT_SECONDS" & wait $!
  trap - INT
  load
  IFS='|' read -r SERVER HOST COUNTRY CITY GROUP <<<"$found"
  HOST=$HOST.nordvpn.com IP=187.15.162.116 STATUS=connected CONNECTED_AT=$(date +%s)
  save
  echo "You are connected to $SERVER ($HOST)!"
}

remember() { LAST_SERVER=$SERVER LAST_HOST=$HOST LAST_COUNTRY=$COUNTRY LAST_CITY=$CITY LAST_GROUP=$GROUP; }
forget() { SERVER="" HOST="" IP="" COUNTRY="" CITY="" GROUP=""; }

# A pause whose time is up connects again to the server it left.
settle() {
  if [[ $STATUS == paused && $PAUSE_END -le $(date +%s) ]]; then
    STATUS=connected SERVER=$LAST_SERVER HOST=$LAST_HOST COUNTRY=$LAST_COUNTRY CITY=$LAST_CITY GROUP=$LAST_GROUP IP=187.15.162.116 CONNECTED_AT=$(date +%s)
    save
  fi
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
  case $PROTOCOL in
    nordlynx) echo NordLynx ;; openvpn_udp) echo "OpenVPN UDP" ;; openvpn_tcp) echo "OpenVPN TCP" ;; nordwhisper) echo NordWhisper ;;
  esac
}

# `set <name> on|off` for a switch held in variable $1, named $2 in the texts.
set_switch() {
  local var=$1 label=$2 value=$3 want
  case ${value,,} in
    on|enabled|true|1) want=enabled ;;
    off|disabled|false|0) want=disabled ;;
    *) echo "Invalid value."; exit 1 ;;
  esac
  if [[ ${!var} == "$want" ]]; then
    if [[ $var == LAN ]]; then
      echo "LAN discovery is already set to $want."
      exit 1
    fi
    echo "$label is already set to '$want'."
    exit 0
  fi
  printf -v "$var" '%s' "$want"
  save
  echo "$label has been successfully set to '$want'."
}

if [[ $1 == init ]]; then
  mkdir -p "$dir"
  # A connect or disconnect still running on the state before must not
  # land in this one: stop every fake call on this folder.
  for proc in /proc/[0-9]*; do
    pid=${proc#/proc/}
    [[ $pid == "$$" || $pid == "$PPID" ]] && continue
    grep -qa fake-nordvpn "$proc/cmdline" 2>/dev/null && grep -qaF "FAKE_NORDVPN_DIR=$dir" "$proc/environ" 2>/dev/null || continue
    pkill -P "$pid" 2>/dev/null
    kill "$pid" 2>/dev/null
  done
  defaults
  preset=$2
  shift 2
  case $preset in
    connected) STATUS=connected SERVER="Poland #282" HOST=pl282.nordvpn.com IP=187.15.162.116 COUNTRY=Poland CITY=Warsaw CONNECTED_AT=$(($(date +%s) - 12358)) ;;
    double) STATUS=connected SERVER="United Kingdom - Netherlands #10" HOST=uk-nl10.nordvpn.com IP=109.70.150.97 COUNTRY=Netherlands CITY=Amsterdam GROUP="Double VPN" CONNECTED_AT=$(($(date +%s) - 723)) ;;
    connecting) STATUS=connecting ;;
    paused) STATUS=paused PAUSE_END=$(($(date +%s) + 272)) LAST_SERVER="Poland #282" LAST_HOST=pl282.nordvpn.com LAST_COUNTRY=Poland LAST_CITY=Warsaw ;;
    signed-out) LOGIN=no ;;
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
  save
  : >"$dir/calls"
  : >"$dir/parents"
  exit 0
fi

echo "nordvpn $*" >>"$dir/calls"
[[ -n ${FAKE_NORDVPN_LOG:-} ]] && echo "nordvpn $*" >>"$FAKE_NORDVPN_LOG"
# What started this call, so a case can tell an argument list from a shell line.
cat "/proc/$PPID/comm" >>"$dir/parents" 2>/dev/null
load

case $PROBLEM in
  daemon)
    echo "We couldn't reach System Daemon."
    exit 1 ;;
  access)
    echo "Permission denied. Please grant necessary permissions to access NordVPN."
    exit 1 ;;
esac

settle
case "$1" in
  status)
    [[ -n $STATUS_HANG ]] && sleep 30
    echo "Status: ${STATUS^}"
    if [[ $STATUS == paused ]]; then
      left=$((PAUSE_END - $(date +%s)))
      echo "Pause time left: $(clock $((left < 0 ? 0 : left)))"
    fi
    if [[ $STATUS == connected ]]; then
      echo "Server: $SERVER"
      echo "Hostname: $HOST"
      [[ -z $NO_IP ]] && echo "IP: $IP"
      if [[ -z $NO_COUNTRY ]]; then
        echo "Country: $COUNTRY"
        echo "City: $CITY"
      fi
      [[ -n $GROUP ]] && echo "Group: $GROUP"
      echo "Protocol: $(protocol_name)"
      [[ $PROTOCOL == nordlynx ]] && echo "Post-quantum VPN: ${PQ^}"
      echo "Transfer: 1.81 GiB received, 3.26 GiB sent"
      echo "Uptime: $(duration $(($(date +%s) - CONNECTED_AT)))"
    fi ;;
  connect|c)
    if [[ $LOGIN != yes ]]; then echo "You're not logged in."; exit 1; fi
    connect "$2" "$3" ;;
  disconnect|d)
    # A disconnect waits for a connect to finish, then takes it down.
    while [[ $STATUS == connecting ]]; do sleep 0.1; load; done
    case $STATUS in
      paused) STATUS=disconnected PAUSE_END=0; forget; save; echo "Pause canceled. You are disconnected from the VPN." ;;
      connected) STATUS=disconnected; forget; save; echo "You are disconnected from NordVPN." ;;
      *) echo "You are not connected to NordVPN." ;;
    esac ;;
  pause)
    case $2 in 5m) s=300 ;; 15m) s=900 ;; 30m) s=1800 ;; 1h) s=3600 ;; 24h) s=86400 ;; *) echo "Usage: nordvpn pause <5m|15m|30m|1h|24h>"; exit 1 ;; esac
    if [[ $STATUS != connected ]]; then echo "You are not connected to the VPN."; exit 1; fi
    remember
    forget
    STATUS=paused PAUSE_END=$(($(date +%s) + s))
    save
    echo "Connection paused for $2." ;;
  set)
    [[ -n $SET_SECONDS ]] && sleep "$SET_SECONDS"
    [[ -n $SET_FAIL ]] && { echo "$SET_FAIL"; exit 1; }
    case $2 in
      killswitch) set_switch KILLSWITCH "Kill Switch" "$3" ;;
      lan-discovery) set_switch LAN "LAN discovery" "$3" ;;
      protection|threatprotectionlite|tplite) set_switch PROTECTION "Real-time protection" "$3" ;;
      notify) set_switch NOTIFY "Notifications" "$3" ;;
      tray) set_switch TRAY "Tray" "$3" ;;
      post-quantum|pq)
        if [[ $PROTOCOL != nordlynx ]]; then
          echo "Post-quantum encryption is not compatible with $(protocol_name). Switch to NordLynx to use this encryption."
          exit 1
        fi
        set_switch PQ "Post-quantum VPN" "$3"
        [[ $STATUS == connected ]] && echo "You're connected to the VPN. Please reconnect to apply the setting." ;;
      autoconnect)
        if [[ ${3,,} == on ]]; then
          AUTOCONNECT=enabled
          save
          echo "Auto-connect has been successfully set to 'enabled'."
        else
          set_switch AUTOCONNECT "Auto-connect" "$3"
        fi ;;
      protocol|technology)
        case ${3,,} in nordlynx|openvpn_udp|openvpn_tcp|nordwhisper) ;; *) echo "Invalid value."; exit 1 ;; esac
        if [[ $PROTOCOL == "${3,,}" ]]; then echo "Protocol is already set to '$(protocol_name)'."; exit 0; fi
        if [[ $PQ == enabled && ${3,,} != nordlynx ]]; then
          echo "This setting is not compatible with post-quantum encryption. To use ${3}, turn off post-quantum encryption first."
          exit 1
        fi
        PROTOCOL=${3,,}
        save
        echo "Protocol is set to '$(protocol_name)' successfully."
        [[ $STATUS == connected ]] && echo "You're connected to the VPN. Please reconnect to apply the setting." ;;
      *) echo "Invalid setting."; exit 1 ;;
    esac ;;
  settings)
    echo "Protocol: $(protocol_name)"
    echo "Firewall: enabled"
    echo "Firewall Mark: 0xe1f1"
    echo "Routing: enabled"
    echo "Analytics: disabled"
    echo "Kill Switch: $KILLSWITCH"
    echo "Real-time protection: $PROTECTION"
    echo "Notify: $NOTIFY"
    echo "Tray: $TRAY"
    echo "Auto-connect: $AUTOCONNECT"
    echo "IPv6: disabled"
    echo "Meshnet: disabled"
    echo "DNS: disabled"
    echo "LAN Discovery: $LAN"
    echo "Virtual Location: enabled"
    [[ $PROTOCOL == nordlynx ]] && echo "Post-quantum VPN: $PQ"
    echo "Allowlisted ports:" ;;
  groups)
    [[ -n $GROUPS_FAIL ]] && { echo "Something went wrong."; exit 1; }
    [[ -n $GROUP_LIST ]] && { printf "%s\n" $GROUP_LIST; exit 0; }
    if [[ $PROTOCOL == nordwhisper ]]; then
      printf '%s\n' Obfuscated Standard_VPN_Servers Dedicated_Server
    else
      printf '%s\n' Dedicated_IP Double_VPN Onion_Over_VPN Standard_VPN_Servers Dedicated_Server
    fi ;;
  account)
    if [[ $LOGIN != yes ]]; then echo "You're not logged in."; exit 1; fi
    echo "Account information"
    echo "Email address: someone@example.com"
    echo "Account created: Jan 3, 2020"
    [[ -n $SUBSCRIPTION ]] && echo "Subscription: $SUBSCRIPTION"
    echo "Dedicated IP: Inactive"
    echo "Dedicated Server: Inactive"
    echo "Multi-factor authentication (MFA): disabled" ;;
  countries)
    [[ -n $COUNTRIES_FAIL ]] && { echo "Something went wrong."; exit 1; }
    printf '%s\n' Germany Lao_Peoples_Democratic_Republic Netherlands Poland Sweden United_Kingdom United_States ;;
  logout)
    LOGIN=no STATUS=disconnected
    forget
    save
    echo "You're logged out." ;;
  login)
    LOGIN=yes
    save
    echo "Welcome to NordVPN!" ;;
  *)
    echo "fake-nordvpn: 'nordvpn $*' is not faked."
    exit 1 ;;
esac
