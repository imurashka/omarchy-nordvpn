import QtQuick
import "../logic/Settings.js" as Settings

// One more entry for a list of the user's own that NordVPN keeps: Add sends it.
// The text goes only when the entry is on the list, so a refused one can be
// corrected, and the keyboard stays for the next one. A half-typed text stays
// also when the list or its switch goes off under it.
ActionField {
  id: field
  // The list as one text, which changes with it.
  required property string entries
  // The entry just sent is on the list.
  signal added()

  button: panel.strings.t("setting.dns-add.add")
  stays: true

  property string sent: ""
  onSubmitted: sent = text.trim()
  // What is typed while the entry is being saved is the next one: it replaces
  // the text, or 53 and then 80 would become the port 5380. A refused entry is
  // not selected any more, so it can be corrected.
  readonly property bool saving: panel.vpn.saving(Settings.listOf(row))
  onSavingChanged: if (sent !== "" && text.trim() === sent) select(saving)
  // `read` calls an entry of the list a double.
  onEntriesChanged: {
    if (sent === "" || !/\.duplicate$/.test(read(sent).error || "")) return
    if (text.trim() === sent) text = ""
    sent = ""
    added()
  }
}
