//@ pragma OmarchyLoadPatch
// The pragma is in the shell.qml of Omarchy too: its Quickshell then loads QML
// files in another way.
import QtQuick
import Quickshell
import qs.Commons as Commons

// tools/look-panel.sh runs this in a quickshell of its own, offscreen: it
// builds the panel (LOOK_PANEL_URL) with the widget settings
// LOOK_PANEL_SETTINGS, gives the panel the properties LOOK_PANEL_SETS,
// opens it, waits for its data and saves its card to LOOK_PANEL_OUT.
ShellRoot {
  id: root
  property var widget: null
  property int step: 0

  function env(name, fallback) {
    var v = Quickshell.env(name)
    return v === null || v === undefined || v === "" ? fallback : String(v)
  }

  function findCard(item) {
    if (!item) return null
    if (item.objectName === "lookPanelCard") return item
    for (var i = 0; i < item.children.length; i++) {
      var found = findCard(item.children[i])
      if (found) return found
    }
    return null
  }

  SandboxBar { id: bar }

  FloatingWindow {
    implicitWidth: 800
    implicitHeight: 1600
    color: Commons.Color.background
    Item { id: host; width: 400; height: Commons.Style.bar.sizeHorizontal }
  }

  Timer {
    interval: 500
    repeat: true
    running: true
    onTriggered: {
      root.step++
      if (root.step === 1) {
        var component = Qt.createComponent(root.env("LOOK_PANEL_URL", ""))
        if (component.status !== Component.Ready) {
          console.log("LOOK_ERROR " + component.errorString())
          Qt.quit()
          return
        }
        var problem = bar.startService(root.env("LOOK_PANEL_URL", ""))
        root.widget = component.createObject(host)
        if (problem !== "" || !root.widget) {
          console.log("LOOK_ERROR could not create the panel: " + (problem || component.errorString()))
          Qt.quit()
          return
        }
        bar.inject(root.widget, JSON.parse(root.env("LOOK_PANEL_SETTINGS", "{}")))
        root.widget.open()
      } else if (root.step === 2) {
        // After open: the panel resets its cursor when it opens.
        var sets = JSON.parse(root.env("LOOK_PANEL_SETS", "{}"))
        for (var key in sets) {
          // A dotted name reaches into an object of the panel: vpn.autoConnectPlace.
          var path = key.split("."), target = root.widget, owner = null
          for (var p = 0; p < path.length - 1 && target; p++) {
            owner = target
            target = target[path[p]]
          }
          var name = path[path.length - 1]
          if (!target || !(name in target)) {
            console.log("LOOK_ERROR --set " + key + ": the panel has no property " + key)
            Qt.quit()
            return
          }
          target[name] = sets[key]
          // Nobody hears of a change inside a plain object (vpn.notices.error), so its owner gets a new one.
          if (owner && Object.getPrototypeOf(target) === Object.prototype) owner[path[path.length - 2]] = Object.assign({}, target)
        }
      } else if (root.step === 8) {
        var card = root.findCard(root.widget)
        if (!card) {
          console.log("LOOK_ERROR no panel card: is app/Panel.qml still built on KeyboardPanel?")
          Qt.quit()
          return
        }
        card.grabToImage(function(result) {
          result.saveToFile(root.env("LOOK_PANEL_OUT", ""))
          console.log("LOOK_SAVED " + Math.round(card.width) + "x" + Math.round(card.height))
          Qt.quit()
        })
      }
    }
  }
}
