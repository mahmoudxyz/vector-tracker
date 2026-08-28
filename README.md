<div align="center">

<img src="build/icon.png" width="88" alt="Vector logo" />

# Vector

**A local‑first desktop tracker for PhD and job applications.**
One YAML file you own and git‑sync — no backend, no accounts, no cloud.

</div>

---

Vector turns a long application search into something you can actually steer. Every
institution, group, role, deadline, and email draft lives in a single YAML file that
*you* keep in git. The app reads **and writes** that file directly (Obsidian‑style), so
every change is a small, readable diff in your own repo.

It tracks two parallel tracks from one model:

- **PhD** — institutions → research groups → your outreach.
- **Jobs** — companies → roles → your applications (with salary, work mode, seniority, source).

Switch tracks with one toggle; every view adapts.

## Highlights

- **Action queue** — a single prioritised “what to do next” list. Overdue and dated items
  first, then ongoing work, each with a plain‑language next step, a countdown, and one‑click
  *open / copy email / advance stage*.
- **Command palette (⌘K)** — one box to jump to any organization or run any command.
- **Deadline track** — a horizontal time axis that plots deadlines like a genome browser plots
  features. Urgency is colour‑coded: clay ≤30 days, ochre ≤90 days, dusk beyond.
- **Pipeline board** — a colour‑coded kanban. **Drag a card between columns** to change its
  status; edit the next action and due date inline.
- **Browse** — filter 150+ targets by country, field, salaried‑only; sort by fit/tier/name;
  live counts.
- **Detail drawer** — click any card to open a fully **inline‑editable** panel: tier, fit,
  contract, programme deadline, every role/group — and a place to **write and store your
  email drafts** (with a starter template you can edit). Everything saves to the file as you type.
- **Right‑click anything** for a context menu (open, website, copy email, move to a status,
  delete).
- **Insight bar** — the whole dataset in four numbers: tier split, pipeline funnel, the share
  that counts toward permanent residence, and your application window.
- **Light & dark themes**, keyboard shortcuts, iCal export of deadlines, and a stale‑follow‑up
  finder.
- **Open any `.yaml` as a project** — start a new tracker anywhere, or point Vector at a file
  inside a repo you already sync.

## Install

### Linux — one command (recommended)

Builds the app and installs it for your user (no root, no FUSE). Adds a launcher to your app
menu and a `vector` command:

```bash
git clone https://github.com/mahmoudxyz/t-tracker.git
cd t-tracker
./scripts/install-linux.sh
```

Then launch **Vector** from your applications menu, or run `vector` (make sure `~/.local/bin`
is on your `PATH`). To open a specific project file: `vector path/to/applications.yaml`.

### Build a distributable installer

```bash
npm install
npm run app:build        # → release/  (AppImage + .deb on Linux, .dmg on macOS, .exe on Windows)
```

- **AppImage:** `chmod +x Vector-*.AppImage` then run it. It needs `libfuse2`
  (`sudo apt install libfuse2`); without FUSE, run it as `./Vector-*.AppImage --appimage-extract-and-run`.
- **.deb:** `sudo dpkg -i release/Vector_*.deb`.

Cross‑building for another OS needs that OS or a CI runner.

### Run from source (no install)

```bash
npm install
npm run app              # desktop window (Vite + Electron)
# or
npm run dev              # plain web app at http://localhost:5173 (edits held in localStorage)
```

## Using it

Four views, in priority order:

1. **Next up** — your action queue. Do the top item.
2. **Pipeline** — drag cards between status columns; edit inline.
3. **Browse** — search and filter your whole target list.
4. **Add** — a form for a new institution/company or group/role.

**Keyboard:** `1`–`4` switch views · `/` jump to search · `⌘/Ctrl+N` new · `⌘/Ctrl+K` command palette · `⌘/Ctrl+O` open a
project · `Esc` closes drawers and menus.

**Tracks:** use the **PhD / Jobs** toggle top‑left. Counts, funnel, and vocabulary switch with it.

**Open / new project:** *File → Open project (any .yaml)…* points Vector at any YAML file (the
choice is remembered), or associate `.yaml` files with Vector and double‑click them. *File → New
project…* creates a fresh empty file. On Linux you can also run `vector somefile.yaml`.

### The data file

Your file is the single source of truth. Edit it in the app or by hand — the app makes
**surgical, comment‑preserving edits** (it splices only the value that changed, never
re‑serialises), so your schema header and formatting survive and each save is a tiny git diff.

Short version of the schema (full version is the comment block at the top of
[`src/data/example.yaml`](src/data/example.yaml)):

```yaml
institutions:
  - name: DKFZ            # PhD entry (track defaults to phd)
    country: DE
    city: Heidelberg
    tier: 1               # 1 apply seriously · 2 parallel · 3 opportunistic
    fit: 5                # your gut rating 1–5
    contract: salary      # salary | stipend | unknown
    counts_pr: true       # does this residence count toward permanent residence
    fields: [cancer-genomics, workflows]
    programme:
      type: structured    # structured | rolling
      deadline: 2027-03-09
      confirmed: false    # true once you verify it on their site
    groups:
      - pi: Name
        focus: What they work on
        status: emailed   # not-contacted | emailed | replied | applied | interview | offer | rejected | archived
        next_action: Follow up about February openings
        due: 2027-01-15   # optional — puts it on the deadline track
        last_contact: 2026-12-01
        draft: |          # your email draft, editable in the app
          Dear Professor …
        notes: Anything

  - name: Roche           # Job entry
    track: job
    country: CH
    tier: 2
    roles:                # jobs use `roles:` instead of `groups:`
      - title: Bioinformatics Engineer
        salary: 90–110k
        mode: hybrid      # remote | hybrid | onsite
        seniority: mid
        source: https://…
        status: applied
```

Missing `track` means `phd`, so any existing PhD‑only file keeps working untouched.

### Syncing with git

The data file is plain YAML, so sync it however you like — commit and push by hand, or point
Vector at a data file inside a repo you already sync. No accounts, no server; every edit is in
your git history.

## Development

```bash
npm run dev          # web app with hot reload
npm run build        # static bundle in dist/
npm run app          # desktop app (Vite + Electron)
npm run app:build    # packaged installers in release/
```

Stack: React 18 + Vite, wrapped in Electron. Structure:

```
electron/     main.cjs (owns the file + IPC), preload.cjs (the renderer↔OS bridge)
src/
  lib/        data.js (parse/normalise/insights), yamlEdit.js (surgical edits),
              dataSource.js (Electron file vs browser fallback)
  components/  DeadlineTrack, Insight, Views (NextUp/Pipeline/Browse), Detail (drawer),
               AddForm, MenuBar, CommandPalette, ContextMenu, Modal, Inline (editors),
               Icon, Logo, ThemeToggle, StatusBar
  data/example.yaml  sample seed; schema documented in its header
```

## License

MIT — see [LICENSE](LICENSE).
