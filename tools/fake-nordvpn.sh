#!/bin/bash
# A stand-in for `nordvpn` that prints what nordvpn-linux 6.1.1 prints in one
# state, so tools/look-panel.sh can draw the panel in that state without the
# real client: fake-nordvpn.sh <state> <nordvpn arguments...>
#   connected | double | off | connecting | paused | signed-out | daemon-down | no-access
# Every command that would change something fails and changes nothing.
state=$1
shift

case $state in
  daemon-down)
    echo "We couldn't reach System Daemon."
    exit 1 ;;
  no-access)
    echo "Permission denied. Please grant necessary permissions to access NordVPN."
    exit 1 ;;
esac

case "$1" in
  status)
    case $state in
      connected)
        printf '%s\n' "Status: Connected" "Server: Poland #282" "Hostname: pl282.nordvpn.com" "IP: 187.15.162.116" \
          "Country: Poland" "City: Warsaw" "Protocol: NordLynx" "Post-quantum VPN: Disabled" \
          "Transfer: 1.81 GiB received, 3.26 GiB sent" "Uptime: 3 hours 25 minutes 58 seconds" ;;
      double)
        printf '%s\n' "Status: Connected" "Server: United Kingdom - Netherlands #10" "Hostname: uk-nl10.nordvpn.com" "IP: 109.70.150.97" \
          "Country: Netherlands" "City: Amsterdam" "Protocol: NordLynx" "Post-quantum VPN: Disabled" \
          "Transfer: 120.5 MiB received, 33.2 MiB sent" "Uptime: 12 minutes 3 seconds" ;;
      connecting)
        printf '%s\n' "Status: Connecting" "Server: Germany #1234" "Country: Germany" "City: Frankfurt" ;;
      paused)
        printf '%s\n' "Status: Paused" "Server: Poland #282" "Country: Poland" "City: Warsaw" "Pause time left: 04:32" ;;
      *)
        echo "Status: Disconnected" ;;
    esac ;;
  settings)
    printf '%s\n' "Protocol: NordLynx" "Firewall: enabled" "Kill Switch: disabled" "Real-time protection: disabled" \
      "Notify: disabled" "Tray: disabled" "Auto-connect: disabled" "Meshnet: disabled" "DNS: disabled" \
      "LAN Discovery: enabled" "Post-quantum VPN: disabled" ;;
  groups)
    printf '%s\n' Dedicated_IP Double_VPN Obfuscated_Servers Onion_Over_VPN P2P Standard_VPN_Servers ;;
  account)
    if [[ $state == signed-out ]]; then
      echo "You are not logged in."
      exit 1
    fi
    printf '%s\n' "Account information" "Email: someone@example.com" "Subscription: Active until Aug 14, 2027" ;;
  countries)
    printf '%s\n' Germany Netherlands Poland United_Kingdom United_States ;;
  *)
    echo "look-panel: 'nordvpn $*' is not run."
    exit 1 ;;
esac
