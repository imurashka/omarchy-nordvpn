"""Print what every key types on each configured keyboard layout.

The country search matches what the user types, so a query typed on the wrong
layout finds nothing: "пук" for "ger" on us,ru. KeyLayouts.js retypes it with
what this prints. A shorter copy of the reader in Omarchy's menu
(omacom/omarchy#21289). This reads the configured layouts through libxkbcommon
and prints a JSON array with one row per layout. Every row lists the character
each key types, plain and shifted, in the same key order, so the character at
one position in two rows comes from the same key press: on us,by, "o" and "ў"
share a position.

Fewer than two layouts print [], as there is nothing to retype between.
"""

import ctypes
import json
import subprocess

# <AD01>..<AD12>, <AC01>..<AC11> and <AB01>..<AB10>: the three letter rows.
LETTER_KEYCODES = frozenset((*range(24, 36), *range(38, 49), *range(52, 62)))


class RuleNames(ctypes.Structure):
  _fields_ = [(name, ctypes.c_char_p) for name in ("rules", "model", "layout", "variant", "options")]


def hyprland_option(name):
  try:
    output = subprocess.run(["hyprctl", "-j", "getoption", f"input:{name}"],
                            capture_output=True, text=True, timeout=2).stdout
    return json.loads(output).get("str") or ""
  except (OSError, subprocess.SubprocessError, ValueError):
    return ""


def layout_rows(names):
  xkb = ctypes.CDLL("libxkbcommon.so.0")
  # Without a type ctypes cuts a pointer to 32 bits.
  xkb.xkb_context_new.restype = xkb.xkb_keymap_new_from_names.restype = ctypes.c_void_p
  context = xkb.xkb_context_new(0)
  if not context:
    return []
  # Letters come from the layout and its variant. When a rules file, a model or an
  # option fails to resolve here, they are enough on their own.
  keymap = None
  for rules in names, ["", "", names[2], names[3], ""]:
    encoded = RuleNames(*(name.encode() or None for name in rules))
    keymap = keymap or xkb.xkb_keymap_new_from_names(ctypes.c_void_p(context), ctypes.byref(encoded), 0)
  if not keymap:
    return []
  keymap = ctypes.c_void_p(keymap)

  def key_char(keycode, layout, level):
    syms = ctypes.POINTER(ctypes.c_uint32)()
    if xkb.xkb_keymap_key_get_syms_by_level(keymap, keycode, layout, level, ctypes.byref(syms)) != 1:
      return ""
    codepoint = xkb.xkb_keysym_to_utf32(syms[0])
    return chr(codepoint) if codepoint >= 0x20 and codepoint != 0x7f else ""

  layouts = range(xkb.xkb_keymap_num_layouts(keymap))
  # A reader takes the first key that types a character, so the letter rows
  # lead: a layout can have letters on the number row or the keypad too.
  keycodes = range(xkb.xkb_keymap_min_keycode(keymap), xkb.xkb_keymap_max_keycode(keymap) + 1)
  keys = [[key_char(keycode, layout, level) for layout in layouts]
          for keycode in sorted(keycodes, key=lambda keycode: keycode not in LETTER_KEYCODES) for level in (0, 1)]
  return list(zip(*filter(any, keys))) if len(layouts) > 1 else []


names = [hyprland_option(f"kb_{name}") for name in ("rules", "model", "layout", "variant", "options")]
# ASCII escapes, so the output does not depend on the locale's encoding.
print(json.dumps(layout_rows(names) if "," in names[2] else [], separators=(",", ":")))
