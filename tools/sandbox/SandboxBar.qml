import QtQuick
import qs.Commons
import qs.Commons as Commons

// What the panel gets from Omarchy's bar and its shell, for the two programs
// that build the panel in the sandbox (sandbox.sh): the colors and the font,
// the one service of the plugin, the save of the widget's settings, the
// tooltip and the switch to the next panel.
QtObject {
  id: bar

  // The plugin's service, which Omarchy's shell builds once for all monitors;
  // null as on a bar from a third party, which gets none.
  property var service: null
  signal entrySaved(var entry)
  signal panelSwitched(int direction)

  property color foreground: Commons.Color.foreground
  property color barForeground: Commons.Color.foreground
  property color urgent: Commons.Color.urgent
  property string fontFamily: Style.font.family
  property int iconSize: Style.space(16)
  property int sizeHorizontal: Style.bar.sizeHorizontal
  property int barSize: Style.bar.sizeHorizontal
  property bool vertical: false
  property string position: "top"
  property bool foregroundAnimationEnabled: false
  property QtObject shell: QtObject {
    function serviceFor(id) { return id === "imurashka.nordvpn" ? bar.service : null }
    // A copy, as the real one gives: every list in it is a new one.
    function updateEntryInline(name, entry) { bar.entrySaved(JSON.parse(JSON.stringify(entry))) }
  }
  function switchPanelFrom(panel, direction) { bar.panelSwitched(direction); return true }
  // The text the bar's tooltip would show now ("" when hidden).
  property string tooltip: ""
  function showTooltip(item, text) { tooltip = text }
  function hideTooltip() { tooltip = "" }

  // Builds the plugin's service (Service.qml beside the panel) as the shell
  // does, before any panel. Returns what went wrong, or "".
  function startService(panelUrl) {
    var component = Qt.createComponent(panelUrl.replace(/Panel\.qml$/, "Service.qml"))
    if (component.status !== Component.Ready) return component.errorString()
    service = component.createObject(null)
    return service ? "" : "could not build the service"
  }

  function stopService() {
    if (service) service.destroy()
    service = null
  }

  // Gives a new panel what Bar.qml's injectProps gives it, in that order: the
  // panel is built without a bar.
  function inject(panel, settings) {
    panel.bar = bar
    panel.moduleName = "imurashka.nordvpn"
    panel.settings = settings
  }
}
