# Makes NordVPN's list of all servers small, for Servers.js. In: the answer of
# https://api.nordvpn.com/v1/servers, 3.6 MB. Out: 70 KB, one entry for all the
# servers that differ only in their number, the end of the host name:
#
#   {"tag":"se-nl","code":"NL","city":"Amsterdam","entry":"SE","groups":[1,19],
#    "technologies":[3,5,35],"numbers":[18,19]}     se-nl18 and se-nl19
#
# It runs outside Omarchy's shell: inside, the answer stops the shell for 0.1 s
# and leaves 70 MB in its memory (docs/how-it-works.md).
#
# A server that is not what we know is left out. An answer without any server is
# an error, so it never takes the place of a good one.
[ .[] | try (
    select(.status == "online")
    | (.hostname | capture("^(?<tag>[a-z]{2}(-[a-z]{1,20})?)(?<number>[1-9][0-9]{0,5})[.]nordvpn[.]com$")) as $host
    | { tag: $host.tag,
        code: .locations[0].country.code,
        city: .locations[0].country.city.name,
        entry: ([.specifications[]? | select(.identifier == "entry_location_country_code") | .values[0].value][0] // ""),
        groups: ([.groups[].id] | unique),
        technologies: ([.technologies[] | select(.pivot.status == "online") | .id] | unique),
        number: ($host.number | tonumber) }
    | select((.code | type) == "string" and (.city | type) == "string")
  ) catch empty ]
| group_by(del(.number))
| map((.[0] | del(.number)) + { numbers: (map(.number) | unique) })
| if . == [] then error("no servers in the answer") else . end
