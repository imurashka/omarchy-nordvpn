# Triage labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the label strings of this repository's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | none                 | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

The two category roles, `bug` and `enhancement`, are labels of the same names.

When a skill mentions a role (for example "apply the AFK-ready triage label"), use the label string from this table. `needs-triage` has no label here (the maintainer, 2026-12-30), so do not create one: an open issue with none of the other four needs triage, unless it has a `wayfinder:*` label.
