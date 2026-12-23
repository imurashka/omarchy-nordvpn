.pragma library

// Did the time of a pause run out without the VPN coming back? One state after
// another goes through next(). Nothing here runs a process or reads a clock.
//
// When the time is up NordVPN's daemon connects once. If that fails it tells
// its app and its tray icon, but `nordvpn status` only says Disconnected, as
// after a disconnect. The time tells the two apart: a disconnect, a connect, a
// sign-out or a restart of the daemon ends a pause before its time is up.
//
// A watch: { from, until, wish, failed }
//   from, until   Disconnected between these two moments means that the VPN did
//                 not come back; `until` is -1 while there is no pause to watch
//   wish          the user ended this pause in the panel: what follows is no error
//   failed        the VPN did not come back, and is still off as far as anybody
//                 knows: a status with no answer does not end it

// `status` gives whole seconds, and its answer takes a moment to get here.
var EARLY_MS = 500
// A look later than this says nothing: the VPN may have come back and gone
// again. More than the time between two polls near the end (Cli.pollInterval).
var LOOK_MS = 10000

function none() {
  return { from: -1, until: -1, wish: false, failed: false }
}

// The watch after one more answer. `status` is Answer's: its state is "unknown"
// while NordVPN does not answer, and that ends the watch, since a daemon that
// restarts forgets the pause. `now` is a clock in milliseconds that only goes
// forward.
function next(before, status, now) {
  var out = none()
  var due = now >= before.from && now <= before.until
  if (status.state === "disconnected") out.failed = before.failed || due
  if (status.state === "unknown") out.failed = before.failed
  if (status.state !== "paused" && status.state !== "connecting") return out
  out.wish = before.wish
  if (out.wish) return out
  if (status.state === "paused") {
    // In its last second a pause has no time left to show: -1.
    out.from = now + Math.max(0, status.pauseLeft) * 1000 - EARLY_MS
    out.until = out.from + EARLY_MS + LOOK_MS
  } else if (due) {
    // The daemon's own try, up to 30 s.
    out.from = now
    out.until = now + LOOK_MS
  }
  return out
}

// The user connects, disconnects, signs out or restores the defaults in the
// panel. The next answers may still say Paused or Connecting.
function wish(before) {
  var out = none()
  out.wish = before.wish || before.until >= 0
  return out
}
