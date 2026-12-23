.pragma library
.import "Cli.js" as Cli

// Does NordVPN answer, and what did it say last? One `nordvpn status` after
// another goes through next(). Nothing here runs a process or reads a clock.
//
// NordVPN's app shows no state of the VPN and no VPN buttons once one
// question to the daemon has failed, and comes back with the next answer. So
// does the panel: no answer is never "Not protected".
//
// An answer: { problem, status, denied, soon }
//   problem   why nobody knows how the VPN is, or "":
//     "starting"  no answer yet since the shell started
//     "silent"    NordVPN does not answer
//     "daemon"    the client says that the service is not running
//     "access"    the client says that the user may not use the service
//   status    what `nordvpn status` said (Cli.parseStatus); its state is
//             "unknown" while there is a problem
//   denied    since when the client says "Permission denied", or -1
//   soon      ask again soon: the state is a new one, or not sure yet

// A service that stops or restarts says "Permission denied" too, for 0.7 s at
// most (docs/nordvpn-cli.md). It is believed when it lasts longer.
var DENIED_MS = 900

function none() {
  return { problem: "starting", status: Cli.parseStatus(""), denied: -1, soon: false }
}

// The answer after one more `nordvpn status`: { code, out, late }, `late` when
// it was stopped at its time limit. `now` is a clock in milliseconds that only
// goes forward.
function next(before, read, now) {
  var status = Cli.parseStatus(read.out)
  if (!read.late && read.code === 0 && status.known) return { problem: "", status: status, denied: -1, soon: status.state !== before.status.state }
  var problem = (!read.late && Cli.statusProblem(read.out)) || "silent"
  var denied = problem !== "access" ? -1 : (before.denied >= 0 ? before.denied : now)
  var unsure = denied >= 0 && now - denied < DENIED_MS
  if (unsure) problem = before.problem || "silent"
  return { problem: problem, status: Cli.parseStatus(""), denied: denied, soon: unsure || problem !== before.problem }
}

// Did the VPN change between two statuses that NordVPN gave, one after the
// other: another state, or another tunnel? A connect can be over before a poll
// sees it; then the server is another one, or the same one is up for a shorter
// time. The end of a connect that was seen is not a new change.
function changed(before, status) {
  if (before.state === "connecting") return false
  return status.state !== before.state || status.server !== before.server || status.uptime < before.uptime
}
