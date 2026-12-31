.pragma library
.import "Answer.js" as Answer

// The error and the notes that the last commands left, and until when each of
// them is true. Every event goes through next(). Nothing here runs a process or
// knows where the panel shows them (Labels.notice, Labels.mainCaptions).
//
//   error      the first line of the last command that failed, or a key of the
//              panel's texts, or ""; `of` is the name of that command (Queue.js)
//   reconnect  a changed setting waits for a reconnect
//   routing    routing has gone on under a VPN that is up. When NordVPN's service
//              started with routing off, nothing gets out before a reconnect, and
//              NordVPN does not say so (docs/nordvpn-cli.md, "set routing")
//   restart    NordVPN has saved a firewall mark that its service uses only after
//              a restart. It never says which mark is in use
//   subnet     NordVPN has added a subnet that it calls too large
//   token      the last logout left the access token valid
// The rest is what next() has to remember:
//   fresh      an error or a note about the VPN is newer than the last status, so
//              the next one shows how its command left the VPN, not a change
//   status     the last status that NordVPN gave
//   seen       a panel was open at that status
//   mark       the firewall mark before Restore, which can put back another one
//   restored   Restore has ended, and no settings after it are read yet
function none() {
  return { error: "", of: "", reconnect: false, routing: false, restart: false, subnet: false, token: false,
    fresh: true, status: null, seen: false, mark: "", restored: false }
}

// What each event ends, whatever else it does.
var ENDS = {
  // The user asked for a command, or pressed Cancel.
  pressed: ["error", "reconnect", "routing", "restart", "subnet"],
  // No panel is open any more: what this opening has shown is old at the next one.
  closed: ["error", "reconnect", "routing", "restart", "subnet", "token"],
  // The open panel went to another screen: an error belongs to the one it was made on.
  screen: ["error"],
  // A login starts.
  login: ["error", "token"],
  // NordVPN says that the user is logged in: the error of a login that failed is
  // over, also when no panel is open to see it.
  loggedIn: ["error"],
  // The service of NordVPN is not there, so it starts anew.
  down: ["restart"]
}

// The notices after one more event. `what` is what the event brings:
//   those of ENDS  nothing
//   "dismissed"    { name }    the user closed this one
//   "notLoggedIn"  { error }   a login did not work
//   "pause"        { failed }  the VPN did not come back after a pause, or that is over (Pause.js)
//   "ended"        { done, state, connects, open }  a command of the queue ended
//                  (Queue.finish), with the state of the VPN; `connects`: a connect
//                  is on its way; `open`: a panel is open
//   "status"       { status, again, open }  a `nordvpn status` ended; `again`: it
//                  began before the last command had ended, and one more follows it
//   "restoring"    { mark }    Restore was pressed, with this firewall mark set
//   "settings"     { mark }    the settings were read after the last command
function next(before, event, what) {
  var out = Object.assign({}, before)
  function end(names) { names.forEach(function(name) { out[name] = none()[name] }) }
  // These are about the VPN, so a change of it ends them.
  function say(name, value) {
    out[name] = value
    out.fresh = true
  }
  function fail(of, error) {
    out.of = of
    say("error", error)
  }
  end(ENDS[event] || [])

  if (event === "dismissed") end([what.name])
  else if (event === "notLoggedIn") fail("login", what.error)
  else if (event === "pause" && what.failed) fail("connect", "pause.failed")
  else if (event === "pause" && before.error === "pause.failed") end(["error"])
  else if (event === "ended") {
    var done = what.done
    if (done.error !== "") fail(done.name, done.error)
    // The command says it of a VPN that is up, NordVPN's app of a paused one too.
    if (!what.connects && (done.needsReconnect || (what.state === "paused" && done.changed && done.name === "post-quantum"))) say("reconnect", true)
    if (!what.connects && what.state === "connected" && done.changed && done.name === "routing" && done.args[2] === "on") say("routing", true)
    if (done.needsRestart) out.restart = true
    if (done.largeSubnet) out.subnet = true
    if (done.name === "defaults") out.restored = done.error === ""
    // Of a logout that ends after the panel closed it would show days later.
    if (done.name === "logout") out.token = what.open && done.tokenStillValid
  } else if (event === "status") {
    // No answer says nothing of a change: the next status is compared with the last one.
    if (what.status.state === "unknown") return before
    if (!before.fresh) {
      var changed = Answer.changed(before.status, what.status)
      // A connect that was on its way may have the old settings still, so a note
      // stays, but an error is old once it has landed.
      var landed = before.status.state === "connecting" && what.status.state === "connected"
      if (changed) end(["reconnect", "routing"])
      // An open panel keeps its error to be read.
      if ((changed || landed) && !before.seen) end(["error"])
    }
    if (!what.again) out.fresh = false
    out.status = what.status
    out.seen = what.open
  } else if (event === "restoring") out.mark = what.mark
  else if (event === "settings" && before.restored) {
    out.restored = false
    if (what.mark !== before.mark) out.restart = true
  }
  return out
}
