import QtQuick
import qs.Commons
import qs.Ui

// A text field with a button beside it, for a row of Settings: Save, or Add for
// a list. Enter on the row puts the keyboard in the field, and there it presses
// the button; Esc puts the saved text back and leaves the field, the arrows
// leave it.
Row {
  id: field
  required property var panel
  // The objects are "<name>Field" and "<name>Button".
  required property string name
  property bool hasCursor: false
  // It cannot be used now, or its change is being saved.
  property bool off: false
  property bool busy: false
  // What NordVPN has, or "" in a field that adds to a list.
  property string saved: ""
  // The longest text it takes, for its width.
  required property string longest
  property string placeholder: ""
  required property string button
  // What a text means: { value } to send, or { error }, a key of texts/.
  required property var read
  // What stands between the field and the button, or null.
  property Component middle: null
  // The keyboard stays in it after the button, for the next one.
  property bool stays: false
  signal pointed()
  signal submitted(string value)

  property alias text: input.text
  // The text that the field was given, not typed.
  property string given: ""
  readonly property var typed: read(input.text)
  readonly property string error: !off && input.text !== "" && input.text !== given && typed.error ? typed.error : ""
  readonly property bool invalid: error !== ""
  readonly property bool ready: !off && !busy && !!typed.value && typed.value !== saved

  spacing: Style.spacing.md
  opacity: off || busy ? panel.metrics.offOpacity : 1

  // Another value from NordVPN replaces the old one and the one just saved, not
  // one that is being typed.
  onSavedChanged: if (input.text === given || typed.value === saved) reset()
  Component.onCompleted: reset()

  function reset() {
    given = saved
    input.text = saved
  }
  function edit() {
    input.forceActiveFocus()
    input.selectAll()
  }
  function leave() { panel.keyCatcher.forceActiveFocus() }
  function submit() {
    if (invalid || off || busy) return
    if (ready) {
      submitted(typed.value)
      if (stays) return
    } else reset()
    leave()
  }

  TextField {
    id: input
    objectName: field.name + "Field"
    width: Math.ceil(sample.advanceWidth) + leftPadding + rightPadding + Style.space(8)
    foreground: field.panel.foreground
    font.family: field.panel.fontFamily
    font.pixelSize: Style.font.bodySmall
    placeholderText: field.placeholder
    enabled: !field.off
    // Off, it would keep the keyboard and drop every key.
    onEnabledChanged: if (!enabled && focus) field.leave()
    maximumLength: 40
    inputMethodHints: Qt.ImhNoPredictiveText | Qt.ImhNoAutoUppercase
    // Numbers and addresses read from the left in every language.
    horizontalAlignment: TextInput.AlignLeft
    LayoutMirroring.enabled: false
    onHoveredChanged: if (hovered) field.pointed()
    onActiveFocusChanged: if (!activeFocus && text === "") field.reset()
    TextMetrics { id: sample; font: input.font; text: field.longest }
    Keys.onPressed: function(event) {
      if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter) field.submit()
      else if (event.key === Qt.Key_Escape) {
        field.reset()
        field.leave()
      } else if (event.key === Qt.Key_Down || event.key === Qt.Key_Up) {
        field.leave()
        field.panel.moveCursor(0, event.key === Qt.Key_Down ? 1 : -1)
      } else if (event.key === Qt.Key_Tab || event.key === Qt.Key_Backtab) field.panel.switchPanel(event.key === Qt.Key_Backtab ? -1 : 1)
      else return
      event.accepted = true
    }
  }
  Loader {
    height: input.height
    sourceComponent: field.middle
  }
  Button {
    objectName: field.name + "Button"
    height: input.height
    text: field.button
    enabled: field.ready
    // The row is dimmed whole while the field is off.
    opacity: field.ready || field.off || field.busy ? 1 : field.panel.metrics.offOpacity
    bordered: true
    foreground: field.panel.foreground
    fontFamily: field.panel.fontFamily
    fontSize: Style.font.bodySmall
    onHovered: function(on) { if (on) field.pointed() }
    onClicked: field.submit()
  }
}
