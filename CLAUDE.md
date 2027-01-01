# FPHM Scheduler — Project Context

## What this is
A scheduling app for a church prayer ministry team, coordinating one-on-one prayer
sessions between external recipients and internal prayer ministers. Built as a
static HTML/JS single-page app, hosted on GitHub Pages, backed by SharePoint Lists
via Microsoft Graph API (not Power Apps, not raw SharePoint hosting — both were
tried and abandoned; see "History" below). A companion minister-facing portal
(`portal/index.html`) lets prayer ministers see their own sessions and manage
their own time off without needing a licensed Microsoft 365 seat — see "Minister
portal" below. A third piece, `intake/index.html`, is the public-facing digital
intake questionnaire recipients fill out before their first session — no sign-in,
save-and-resume via a link, digital signature — with staff and minister views
of completed forms built into this same app; see "Intake Forms" below.

## Architecture
- **Frontend**: four apps, mostly self-contained single files (vanilla JS, no
  build step, no framework): `index.html` (production admin scheduler),
  `preview/index.html` (staging copy for testing unreleased changes against
  real data), `portal/index.html` (minister-facing companion app),
  `intake/index.html` (public recipient-facing intake form). The one
  deliberate exception to "all logic per file": `js/formConfig.js` (the
  intake question schema) and `js/formEngine.js` (its rendering/validation
  logic) are shared via `<script src="../js/...">` — so editing a question
  is ever only a one-file change — across `preview/index.html`,
  `portal/index.html`, and `intake/index.html` as of the Intake Forms merge
  (2026-09-24). **`index.html` (production) does not load either shared
  file yet and has no Intake Forms tab** — the merge commit was explicitly
  a "preview build," not yet promoted; see "Intake Forms" below and the
  "Not yet done" bullet there.
- **Hosting**: GitHub Pages, org repo `FPHM2026/prayer-scheduler` (public),
  deployed from the `main` branch root — `/preview/`, `/portal/` and
  `/intake/` are just subfolders in that same deployment, not separate
  hosting setups:
  - Production scheduler: `https://FPHM2026.github.io/prayer-scheduler/`
  - Minister portal: `https://FPHM2026.github.io/prayer-scheduler/portal/`
  - Public intake form: `https://FPHM2026.github.io/prayer-scheduler/intake/`
  - Preview build of the scheduler: `https://FPHM2026.github.io/prayer-scheduler/preview/`
    — see "Deployment workflow" below before editing this file.
- **Auth**: MSAL.js (`@azure/msal-browser`, loaded via jsDelivr CDN,
  `cacheLocation: "sessionStorage"`) — everyone signs in with their normal
  Microsoft 365 account via a popup, admins and ministers alike.
- **Data**: Microsoft Graph API (`https://graph.microsoft.com/v1.0`), talking
  directly to SharePoint Lists on the church's site. Not the older SharePoint REST
  API (`_api/web/...`) — that doesn't support CORS from an external origin; Graph
  does, via a registered Azure AD app.

## Deployment workflow (preview → production)
For anything bigger than a trivial/safe fix, build and test in
`preview/index.html` first, never `index.html` directly:
1. Edit `preview/index.html`. It carries one block production doesn't have
   — a `#previewModeBanner` (HTML near the top of `<body>`, CSS a few lines
   above it) — strip that back out if copying preview's content wholesale
   into production. The **Changes tab** (`panel-changes`, its nav button,
   the `CHANGE_LOG`/`CHANGE_LOG_ARCHIVE` arrays + `renderChangeLog()`) is
   NOT preview-only, unlike the banner: it originally was meant to be
   stripped at promotion too, but that step got missed on the 2026-09-27
   promotion, and the user decided to just keep it in production rather
   than have it stripped back out — so as of that date it ships in both,
   unconditionally, moved to the *end* of the tab list in both (it was
   previously first and default-active specifically so a reviewer's first
   click landed on "what changed" — no longer the case now that it's
   permanent in both builds). Still add one new dated entry to `CHANGE_LOG`
   (newest at the top) on every preview publish, written in plain language
   describing what to actually go check, not a commit log. The tab has a
   Recent/Archive switch: `CHANGE_LOG` is "Recent" (only what's live in
   preview but not yet in production); `CHANGE_LOG_ARCHIVE` is "Archive"
   (already shipped, kept for reference). As step 6 below promotes entries
   to production, move those same `CHANGE_LOG` entries onto the *top* of
   `CHANGE_LOG_ARCHIVE` instead of deleting them — `CHANGE_LOG` should end
   up empty right after a full promotion, since preview and production are
   back in sync at that point.
2. Bump `const APP_VERSION = "..."` in preview/index.html (date + counter,
   e.g. `"2026-09-15.1"`). Two independent checks read this: each page polls
   its own deployed copy's APP_VERSION and prompts a reload if what's loaded
   is stale; separately, production's own page polls preview/index.html's
   APP_VERSION and shows a small "preview build differs" badge whenever it
   doesn't match production's — the two files should carry the *same*
   APP_VERSION once (and only once) they're fully back in sync content-wise.
3. Test locally: `python -m http.server <port>` in the repo root + the
   Claude_Browser tools, injecting mock `account`/`ministers`/`sessions`/
   `blackouts`/`locations` directly in the console to bypass real MSAL/Graph
   calls. This validates the app's own logic; it can NOT validate Entra/
   SharePoint permission configuration — that needs the user testing live
   against the real tenant with a real account (see "Style/tone notes").
4. Commit + push preview/index.html straight to `main` — GitHub Pages serves
   both files from the same branch root, so `/preview/` is just a URL path.
5. Have the user test against real data at the live preview URL.
6. **MANDATORY promotion checklist (missing item 3 broke production from
   2026-09-27 until it was caught on 2026-09-29 — Intake Forms tab, the
   questions editor showing "Loading…", and the minister→portal redirect
   all silently failed):** (1) strip the `#previewModeBanner` CSS + div;
   (2) **fix the preview-only relative paths**: grep production
   `index.html` for `"\.\./` and change `../js/formConfig.js`,
   `../js/formEngine.js`, `../intake/` (both the Open Intake Form link and
   `INTAKE_URL`) and `../portal/` (`PORTAL_URL`) to `js/…`, `intake/`,
   `portal/` — gotcha #13; (3) diff `index.html` against
   `preview/index.html` — the differences should be exactly the banner
   plus those five path lines, nothing else; (4) only then commit/push.
   To promote: either copy preview/index.html over index.html wholesale and
   strip the preview-banner block back out (when *all* of preview's changes
   are ready), or cherry-pick specific edits into index.html directly (when
   preview has multiple features in flight and only some are ready). Bump
   index.html's own APP_VERSION to match. Verify locally again before
   pushing. In the same pass, move whichever `CHANGE_LOG` entries just went
   live onto the top of `CHANGE_LOG_ARCHIVE` in preview/index.html (see step 1).
7. After every push to `main`, also fast-forward the `preview` git branch:
   `git checkout preview && git merge main -m "Sync preview branch" && git
   push origin preview && git checkout main`. GitHub Pages does NOT serve
   from this branch — hosting is always from `main` regardless — keeping it
   synced is just a clean history checkpoint of when preview and production
   last matched.

`portal/index.html` doesn't go through this dance — it's pushed directly to
`main`, since it's a fully separate file that never touches the production
scheduler's own code.

## Config values already in the code (in `index.html`, top of the `<script>`)
- Azure AD Client ID: `549f5207-d7f8-4924-9bde-30532d90c1d2`
- Azure AD Tenant ID: `b9e447ab-c42c-4b04-92c8-d629b0ce320d`
- SharePoint site URL (hardcoded, `SITE_URL` constant):
  `https://creeksidechurch.sharepoint.com/sites/FreedomPrayer`
- Redirect URI registered on the Azure AD app: must exactly match the GitHub
  Pages URL above (trailing slash included).
- Graph API permission granted: `Sites.ReadWrite.All` (delegated, admin consent
  already granted for the org).

## SharePoint Lists (the actual data store)
- **PrayerMinisters**: Title (name), Email (their real, checkable contact
  address — what staff use to reach them), Phone, **SignInEmail** (their
  unlicensed Entra ID sign-in address for the minister portal — not a real
  inbox, deliberately a separate field from Email so giving someone portal
  access never overwrites how you actually contact them), Status (Choice:
  Active/Inactive), **Gender (Choice: Male/Female, added 2026-09-17)** — feeds
  the same-sex team-preference matching on the Schedule & Planning tab, see
  "Planning Slots" under "Features implemented" below. ~~PortalPassword~~ —
  briefly added 2026-09-27, then removed the same day once the password
  design settled on a shared, non-stored default (see "Add/Edit Minister
  creates the actual sign-in account" under "Features implemented" below).
  If you added this SharePoint column while following an earlier version of
  this doc, it's safe to delete — nothing reads or writes it anymore.
- **PrayerSessions**: Title, SessionDate, SessionEndDate, RecipientName,
  RecipientContact, AssignedMinisterIDs (comma-separated minister IDs, plain
  text), LeadMinisterIDs (comma-separated subset of the above who are "Lead"
  rather than "Support"), LocationName (plain text, not a true Lookup column —
  written as plain text matching a Locations list Title, chosen deliberately to
  avoid Graph's LookupId complexity), Notes (plain text — must be Plain text
  format, not Rich text, or it stores HTML), ApptType (Choice: First/
  Follow-up/Drop-in/Training — the last two are used by the Drop-in/
  Training quick-add buttons, see "Features implemented" below), Status
  (Choice: Scheduled/Completed/
  **Waiting**), PreviousSessionId (Number,
  links a follow-up session back to the one it followed), WaCreated (Yes/No),
  WaLink (plain text), **Priority (Yes/No, default No)** — flags a Waiting entry
  to the top of the Planning tab regardless of how long they've been waiting.
  **Contacted (Yes/No, default No)** — added to SharePoint 2026-09-17.
  Tracks whether the admin has reached out to a Waiting entry (see the
  Planning tab bullet under "Features implemented" below).
  **RecipientGender (Choice: Male/Female, added 2026-09-17)** and
  **GenderPreference (Choice: Mixed/Same-sex, default Mixed, added
  2026-09-17)** — the recipient's own gender and whether they want a
  same-sex team; used by the Planning Slots feature (see below).
  A Waiting-status item has SessionDate/SessionEndDate/LocationName/
  AssignedMinisterIDs/LeadMinisterIDs blank until it's actually scheduled.
  "Days waiting" is computed client-side from the item's own SharePoint
  `createdDateTime` metadata — there is no dedicated DateAdded field for this.
  **IntakeResponseId (Number, optional, added 2026-09-26)** — a
  staff-confirmed link from this session/Waiting entry to a specific
  IntakeResponses item, overriding the plain name-match
  `findIntakeForRecipient()` otherwise falls back to. See "Intake form
  linking" under "Intake Forms" below.
  **ConfirmedMinisterIDs and DeclinedMinisterIDs (both Single line of text,
  Plain text — MUST be added to SharePoint by hand, not created
  automatically; ConfirmedMinisterIDs added 2026-09-27, DeclinedMinisterIDs
  added the same day right after)** — mutually exclusive comma-separated
  subsets of AssignedMinisterIDs: who's confirmed, and who's declined, from
  their own portal card, that they're actually coming — same shape as
  LeadMinisterIDs. Both only ever written by `setMyAttendance()` in
  `portal/index.html` — the signed-in minister setting/clearing their own
  attendance response, never anyone else's. See "Minister attendance
  confirmation" under "Features implemented" below.
- **BlackoutDates**: Title (minister name), BlackoutDate (Date), **EndDate
  (Date, optional)** — blank/null means a single-day blackout; set means an
  inclusive date range. Notes (Plain text)
- **Locations**: Title (location name) — deliberately simple, just a name.
  Managed from the Settings tab's Locations sub-view (add/delete) since
  2026-09-19 — see "Features implemented" below for the deletion-safety
  fallback that keeps a deleted location's name on any session that already
  used it.
- **PlanningSlots** (added 2026-09-17): Title, SlotDate (Date), StartTime/
  EndTime (plain text, "HH:MM" 24-hour — not a true Time column), Status
  (Choice: Open/Tentative/Booked/**Drop-In** — note the hyphen and capital
  I; don't confuse with PrayerSessions' own ApptType="Drop-in", lowercase i,
  a separate field on a separate list), ClaimedWaitingId (Number, the
  claimed PrayerSessions Waiting item's ID), ClaimedDate (Date),
  ProposedMinisterIDs / ProposedLeadIDs (comma-separated, same plain-text-ID
  convention as AssignedMinisterIDs/LeadMinisterIDs above), LinkedSessionId
  (Number, the real PrayerSessions item once Booked), Notes (Plain text).
  See "Planning Slots" under "Features implemented" for how the states flow.
- **TimeWindows** (added 2026-09-19): backs the Settings tab's Quick Slots
  and Sessions sub-views. Title (free label, e.g. "Sunday", "Drop-In",
  "Default Location"), Kind (Choice: Weekday/DropIn/DefaultLocation),
  DayOfWeek (Number, 0=Sunday…6=Saturday — only set on Weekday rows, blank
  on the other two kinds), StartTime/EndTime (plain text, "HH:MM" 24-hour,
  same convention as PlanningSlots above — used on Weekday and DropIn rows,
  blank on DefaultLocation), LocationName (plain text matching a Locations
  list Title, same convention as PrayerSessions' own LocationName — used on
  DropIn and DefaultLocation rows, blank on Weekday). Exactly one Weekday
  row per configured default day, exactly one DropIn row, exactly one
  DefaultLocation row — no separate "enabled" flag, presence as a Weekday
  row *is* enabled for that day.
- **IntakeResponses** (added 2026-09-24, see "Intake Forms" below for the
  full feature): Title (recipient name once known, else "New intake"),
  Token (Text, a random UUID — the anonymous recipient's resume secret,
  never shown to staff/ministers), RecipientName / RecipientEmail (Text,
  mirrored from the `name`/`email` answer keys on every save),
  **Status (Choice: InProgress/Submitted/Archived — "Archived" added
  2026-09-28; add it as a real Choice option in SharePoint too, not just
  here, so it displays correctly in SharePoint's own UI — Graph writes it
  as plain text regardless of the Choice column's defined options, so the
  app works either way, but the list view in SharePoint itself would show
  it oddly without the option added)**, ResponsesJSON (Multiple lines of
  text, **Plain text**, "Allow unlimited length" enabled — the entire
  answers object as JSON, keyed by question id from `js/formConfig.js`;
  this is *why* adding/removing a question never needs a SharePoint schema
  change), SignatureDataUrl (Multiple lines of text, Plain text, unlimited
  length — base64 PNG from the signature canvas), SubmittedAt (Date and
  Time, set only on final submit). The Ministers SharePoint group has Read
  only on this list (granted separately from its Contribute on
  BlackoutDates) — see "Intake Forms" for why that boundary is
  client-side-only, same as everywhere else ministers' access is scoped.
- **IntakeFormSchema** (added 2026-09-25): a single-item list holding the
  ENTIRE intake question schema as one JSON blob — Title (always
  "Current"), SchemaJSON (Multiple lines of text, Plain text, unlimited
  length — same JSON shape as `js/formConfig.js`'s
  `window.FPHM_INTAKE_CONFIG`), SchemaVersion (Number, incremented on every
  save, purely informational — no code reads it). This is what the "Edit
  Intake Questions" tab writes to and what `intake/index.html` fetches
  (via the Cloudflare Worker's `/api/intake/schema`) and both
  `preview/index.html`/`portal/index.html` fetch (via their own delegated
  Graph session) to override the hardcoded default from `js/formConfig.js`
  at runtime — see "Intake Forms" below for the full mechanism. No new
  SharePoint permission grant was needed for this one: staff already have
  full read/write via existing delegated access, and it's covered by the
  same app-only `Sites.Selected` grant the Worker already had for
  IntakeResponses.
- **Prospects**: retired. The app no longer reads this list at all — replaced
  by PrayerSessions items with Status="Waiting" (see above). The list itself
  still exists in SharePoint with whatever old data was in it; run
  `FPHM Scheduler Import Prep/migrate-prospects-to-waiting.console.js` once
  (same browser-console pattern as the historical session import) to copy any
  remaining entries over as Waiting sessions, then archive/delete the
  Prospects list yourself whenever you're ready. Not done automatically —
  Claude has no SharePoint write access outside a session you're driving.

## Features implemented
Every list-style tab (Schedule, Completed Sessions, Prayer Ministers,
Blackout Dates) is grouped into collapsible accordion cards by recipient or
minister, collapsed by default, with a "Session #N" chip computed once per
recipient across their full chronological history (any status, including a
Waiting entry) — not per-view. A shared bottom-sheet modal pattern (full
width, slides up from the bottom, capped at 90vh) is used for every form
(New Session, Minister, Blackout Date); the confirm dialog and Add Location
stay as small centered modals. Main nav is a sticky, single-row,
horizontally-scrolling tab strip on mobile/tablet; desktop restores the
fuller header and lets tabs wrap. Every search field across both this app
and the portal has an inline clear (×) button, shown only once there's text
to clear. Every card-facing date (session rows, group summaries, stats
ranges) includes the year, via the shared `fmtDate`/`fmtShort` helpers.

- Schedule tab: grouped by recipient, search, Upcoming/All/Past filter,
  soonest-upcoming-first sort, plus "+ Drop-in" and "+ Training" quick-add
  buttons alongside "+ New Session" — see the Drop-in/Training bullet below
  for what those prefill.
- New/Edit/Follow-up session form: recipient info, date + day-of-week label,
  a quick-select start-time button auto-generated from that date's weekday
  default (one preset per configured day — see the Settings tab's Quick Slots
  section below; "No preset window for this day" shows instead for a day with
  no configured default), custom start/end time (plain native time inputs, no
  granularity restriction), location dropdown with inline "add new location",
  appointment type (First/Follow-up/
  Drop-in/Training, smart-defaulted), status (Scheduled/Completed — hidden on
  new sessions, shown when editing), minister multi-select (2+ required) with
  Lead/Support role toggle per minister, live "also on this date" panel,
  per-minister upcoming-session-count badge, blackout-date flagging,
  minister-specific double-booking prevention (two sessions CAN overlap in time
  if they share no ministers — only blocks if a specific minister would be in
  two places at once), notes, WhatsApp group-created toggle + optional invite
  link. The same modal doubles as the Waiting-list form (see Planning below) —
  a `sessKind` flag ('session' vs 'waiting') shows/hides the scheduling-only
  fields rather than being a separate form.
  - **Recipient session history + team pre-fill**: once the typed recipient
    name matches prior PrayerSessions records (name-match based — recipients
    aren't persistent records), a collapsed-by-default panel expands into
    every matching prior session, most recent first — date with weekday
    (`fmtDate`), ministers with Lead/Support (`ministerNamesOf`), and that
    session's notes — each row with a "Use this team" action. Replaces the
    old one-line "last session with this recipient" hint. The most recent
    session's team auto-applies for a genuinely new session only (not an
    edit, not a follow-up, not a Drop-in/Training preset — each of those
    already has its own correct minister source and must not be overridden),
    visibly instead of silently, so a one-off substitution is something the
    admin can catch and override rather than something that quietly becomes
    the new default. Same recipient match as the autocomplete above; zero
    new data — pure client-side logic against sessions already loaded.
    - **Recipient DETAILS (Contact/Gender/Team Preference) auto-fill for
      Waiting too** (added 2026-09-26): gated separately from the team
      auto-apply above (`historyDetailsAutoOk`, not `historyAutoApplyOk`)
      since these describe the *recipient*, not a team assignment — they're
      just as useful adding someone to the Waiting list as starting a new
      session, unlike the minister team (a Waiting entry has no team yet,
      see the PrayerSessions schema notes above). Sources from the single
      most recent matching record of *any* status, not just real sessions —
      a Waiting entry already carries these same three fields from when it
      was first created, so someone whose only prior record is another
      Waiting entry still gets their details back. Both the typeahead pick
      (`pickRecipNameAt`) and the history panel's own auto-apply
      (`renderRecipientHistory`) share the one `historyAutoName`
      once-per-distinct-name tracker so neither path re-fires or clobbers a
      manual edit while the admin keeps typing a still-matching name.
  - **"+ Drop-in" / "+ Training" quick-add buttons**: prefill the form for a
    shared group event — recipient name set to "Sunday Drop-In" / "Training",
    Appointment Type set to match, every Active minister pre-selected as
    Support, Recipient Contact, Recipient Gender, and Team Preference all
    hidden (none apply to a group session). Drop-In further defaults Start/
    End Time and Location from the Settings tab's own Sunday Drop-In row
    (Quick Slots section) — falls back to 5:00–8:15pm / "Kids' Wing" by name
    if that row hasn't been configured yet. Excluded from every statistic
    (the Completed Sessions combo
    card, the Prayer Ministers tab's hours/serving numbers) since assigning
    every minister to the same session would otherwise wildly inflate those —
    the underlying session records still show up normally in the plain
    lists, just not in the aggregates.
- Completed Sessions tab: grouped by recipient, read-only, search, plus a
  collapsible combo stats card — YTD / Last Year / Lifetime columns for
  session count and unique recipients (with a first-time vs. follow-up
  breakdown per column and a % delta badge on the Last Year column), a
  "Since &lt;Month Year&gt;" lifetime range label computed from the earliest
  completed session on record, and a monthly trend chart comparing this
  year to last. Same combo card design ported to the portal's own Completed
  Sessions tab, scoped to just that minister's sessions.
- Planning tab: **superseded 2026-09-17 by the Schedule & Planning tab below**
  — the old Schedule and Planning tabs' HTML/JS are both still fully intact
  in `preview/index.html`, just deliberately unlinked from the main nav (see
  the comment above the `<nav>` block) as an easy-to-restore fallback, not
  deleted. What follows describes that retained-but-hidden code, unchanged:
  PrayerSessions items with Status="Waiting" (no separate
  Prospects list — see above), sortable by longest-waiting or highest session
  number, priority-flagged entries always pinned to the top, flag/schedule/
  edit/delete actions per entry. "Schedule Session" reopens the same session
  modal with the scheduling fields revealed, converting the same record.
  A phone-icon "Contacted" toggle (`toggleContacted`) plus a small badge next
  to Priority records whether the admin has reached out — a manual flag for
  an external action, same pattern as `WaCreated`'s WhatsApp toggle; the app
  never sends anything itself. Fully independent of Status — toggling it
  doesn't move an entry out of Waiting, only "Schedule Session" does that.
- **Schedule & Planning tab** (added 2026-09-17, promoted to production the
  same day): replaces the old
  Schedule + Planning tabs with one merged view backed by the new
  PlanningSlots list, so every slot state — Open, Tentative, Booked, or the
  recurring Drop-In — is one collapsible accordion card grouped by week, with
  a Booked card's expanded body showing the same facts the old Schedule tab
  row did (recipient, contact, team, notes). Out of scope for this change,
  per explicit decision: the minister-facing `portal/index.html`'s own
  Schedule tab is untouched.
  - **Capacity**: a normal date's slot count is `floor(activePMs / 2)` where
    activePMs excludes anyone blacked out that specific date (matched by
    minister *name*, same convention as `renderMinisterList` elsewhere — not
    an ID join) — a session always needs exactly 2 PMs, so an odd one out
    just sits that date out.
  - **Quick Add Slots**: a modal with "Next 4 Weeks"/"Next Calendar Month"
    range presets (or a manual date range), a day-of-week filter, and a live
    per-date breakdown before confirming. The number of slots it creates per
    date is capacity minus however many already exist there, clamped at
    0 — idempotent by construction, so re-running it over an
    already-provisioned or now-unavailable date adds nothing.
  - **4th Sunday = Drop-In**: `isFourthSunday()` overrides the normal
    capacity math entirely for that one date each month — a single Drop-In
    slot instead of the usual 2-PM-pair slots, timed from the same
    Settings-configured Sunday Drop-In row as the "+ Drop-in" button above
    (fallback 5:00–8:15pm if unconfigured).
  - **Custom slots**: a "+ Add custom slot" affordance on any date that
    already has calculated slots lets the admin add one more, with a Type
    picker — Regular (a claimable PlanningSlot, same as always), Sunday
    Drop-In (also slot-based, mirrors Quick Add's own Drop-In slot), or
    Training (opens the normal session modal pre-filled with that date
    instead — Training has no slot concept anywhere else in the app, so this
    reuses the existing save path and its conflict checks rather than
    duplicating them). Regular/Drop-In use the same minister-double-booking
    rule as everywhere else (blocks only on an actual time *overlap*, not
    merely the same day).
  - **Claiming**: an Open slot's picker lists every unclaimed Waiting
    candidate; expanding one shows their prior-session history (if any) to
    reuse a past team via "Use this team," or "Claim with auto-pick" to
    build a fresh team from who's actually free for that slot's date/time
    (excluding anyone already committed to an overlapping Tentative/Booked/
    Drop-In slot elsewhere that day).
  - **Gender preference** (Male/Female on PrayerMinisters; RecipientGender +
    GenderPreference on PrayerSessions/Waiting, see schema above): the
    capacity/Quick-Add math stays gender-agnostic on purpose — the
    preference only affects availability *after* someone with a same-sex
    requirement is being matched, not before. An Open slot's header always
    shows live "Available now: N PMs (XF, YM)." Auto-picking a team for a
    Same-sex-preference candidate with no usable history is a **hard
    block** if fewer than 2 of the needed gender are actually free right
    now (mirrors the existing "at least 2 PMs" hard-block on the session
    form). Reusing a *specific* historical team is always allowed even if
    it doesn't match, just flagged with a non-blocking "⚠ doesn't match…"
    warning instead (mirrors the existing Blackout Dates soft-override
    pattern) — a deliberate, visible admin choice is never second-guessed.
  - **Contacted stays available after claiming, right in the slot's
    summary row** (`renderSlotCard()`, added 2026-09-28, at the user's
    request — moved from the expanded body to the summary the same day,
    also at the user's request, so it's usable without expanding the
    accordion): a Tentative slot's collapsed header row shows the same
    Contacted icon-button the Unplaced Candidates card shows, next to the
    toggle button — previously it disappeared the moment a waiting
    candidate was claimed onto a slot, since only the Unplaced Candidates
    view rendered it, and the first fix only added it back inside the
    expanded `renderTentativeBody()`, not the summary. Structurally it's a
    **sibling** of the `.slot-header` toggle button, not nested inside it —
    a `<button>` can't nest inside another `<button>` — wrapped together in
    a flex row, with `event.stopPropagation()` on the Contacted button so
    clicking it doesn't also toggle the accordion open/closed. Same
    `toggleContacted()` call either way; the expanded body still shows a
    small "Contacted" tag next to the name for context, just not a second
    copy of the button.
  - **Booking**: "Book This Session" on a Tentative slot opens the normal
    session modal pre-filled from the slot (date/time/team), converting the
    claimed Waiting record in place into a real session on save — same
    underlying mechanism as the old `scheduleFromWaiting`. On save, the
    slot is PATCHed to Booked + LinkedSessionId + the session's actual
    saved times. A Drop-In slot's own "Record Drop-In Session" button
    reuses the existing "+Drop-in" preset (recipient/appt-type/full active
    roster prefilled) the same way, just also pinning the date and PATCHing
    the slot on save.
- Prayer Ministers tab (merged Minister Overview + roster management into
  one tab): grouped by minister, Active/Inactive sub-tabs, search, date range
  defaulting to year-to-date, collapsible stats block (hours this range vs.
  the same calendar range last year, active ministers serving, avg hours per
  minister), a sort toggle cycling Next Appointment ⇄ A→Z, per-minister
  upcoming sessions, activate/deactivate/edit/delete actions per minister
  - **Add/Edit Minister can create and manage the actual sign-in account**
    (added 2026-09-27, promoted to production the same day):
    previously, creating a minister's unlicensed Entra account was entirely
    a manual step in the Microsoft 365 admin center (still documented under
    "Minister portal" below) — this makes the app itself do it via Graph,
    gated behind two delegated scopes (added to `GRAPH_SCOPES`):
    `User.ReadWrite.All` and `Directory.AccessAsUser.All`. Both need their
    own admin consent in Entra (a manual step, same category as the
    original `Sites.ReadWrite.All` consent in gotcha #7) for a signed-in
    admin who actually holds a role that can manage users (User
    Administrator or similar). **Both scopes are required**:
    `User.ReadWrite.All` alone creates accounts fine (`POST /users`) but
    gets a 403 `Authorization_RequestDenied` on the password-reset `PATCH`
    specifically — confirmed by extensive live troubleshooting the same day
    (ruled out: stale token, missing role, wrong app/tenant, guest-type or
    hybrid-synced target, a Continuous-Access-Evaluation claims challenge,
    even reproduced identically through Microsoft's own Graph Explorer)
    before a Microsoft Q&A thread surfaced `Directory.AccessAsUser.All` as
    the actual missing piece — adding it fixed the PATCH immediately.
    - **"Also create their sign-in account"** — a checkbox on Add Minister,
      checked by default (unchecking it just saves the roster entry, same
      as before this feature existed). Only shown when the minister doesn't
      already have one (`signInEmail` blank) — an existing account can only
      have its password changed here, not be recreated.
    - **`generateSignInEmail()`** suggests `firstname.lastname@` +
      `PORTAL_ACCOUNT_DOMAIN` (`creeksidechurch.ca`) into the Sign-In Email
      field as the admin types the name — a starting point, not a hard
      rule; it's an ordinary editable field, so a collision with an
      existing tenant account just needs a hand-adjustment before saving.
      Never overwrites a value already there (editing an existing minister,
      or a value the admin has already hand-typed — tracked via a
      `dataset.touched` flag on the field, not a second piece of state).
    - **The password is always temporary, and always the same shared,
      year-stamped default** — `defaultTempPassword()` returns
      `'FPHM' + currentYear + '!'` (e.g. `FPHM2026!`). Both
      `createMinisterAccount()` and `updateMinisterAccountPassword()` set
      `forceChangePasswordNextSignIn: true`, so Entra always forces the
      minister to pick their own real password the first time they sign
      in — this was tried first as an admin-typed, persisted password
      (`forceChangePasswordNextSignIn: false`) and Graph rejected that
      combination outright (see above), so there was never a "real,
      ongoing" password for an admin to usefully store or look up anyway.
      Since it's always temporary, it's deliberately **not masked and not
      stored anywhere** — no SharePoint column for it (an earlier
      `PortalPassword` column was added, then removed the same day once
      this design settled; safe to delete if you added it). Add Minister
      prefills the plain-text field with this year's default (still
      editable if you want something else for one person); Edit Minister
      shows a **"Reset to a new temporary password"** button instead of an
      always-editable field, so a save never silently changes an existing
      minister's password by accident — clicking it reveals the field
      prefilled with this year's default and saving commits the reset.
    - **Account creation also adds the new minister to
      `ENTRA_MINISTERS_GROUP_ID`, an Entra security group** (named "Prayer
      Ministers" in the tenant; added 2026-09-27, same day) — this group,
      not the Entra account by itself, is the actual access boundary for
      the minister portal: the SharePoint site's own permissions are
      granted to this group rather than to individual users, so skipping
      this step would leave someone with a working sign-in but a blank
      portal. `addMinisterToEntraGroup()` is a plain delegated Graph call
      (`POST /groups/{id}/members/$ref`), gated behind one more scope
      (`GroupMember.ReadWrite.All`, added to `GRAPH_SCOPES`) — **its own
      admin consent step**, same category as the other scopes above.
      **This replaced a same-day-earlier, now-removed design** that used a
      classic SharePoint site permission group instead: Graph v1.0 has no
      endpoint for classic SharePoint site-group membership, so that
      version called the SharePoint REST API directly and needed its own
      token, an `EnsureUser` call, and a retry loop of up to 10 attempts /
      12 seconds apart (~2 minutes worst case) to work around SharePoint
      taking well over a minute to recognize a just-created Entra account.
      Switching the actual access grant from a SharePoint group to an Entra
      group sidesteps that propagation lag entirely — Graph's own group
      membership has no such delay — at the cost of one manual,
      one-time reconfiguration: the SharePoint site's permission grant had
      to be pointed at the new Entra group instead of the old SharePoint
      group. With account creation now doing both the Entra account and
      the group membership, adding a minister to the team is just filling
      out the form — no manual step left afterward, and no multi-minute
      wait either.
    - **Any failure in this chain blocks the whole save**, not just a
      warning: if the checkbox is checked and either the Entra account
      creation or the group add fails (a taken UPN, a 403 from a signed-in
      account that doesn't actually hold the right role, etc.), the
      minister record itself is NOT saved either — the error surfaces in
      the modal, distinguishes which step failed (the group-add error
      explicitly says the Entra account WAS created, so the admin knows to
      add them to the group by hand rather than retry account creation),
      and the admin fixes the issue and retries, rather than the roster
      silently ending up with a minister record that has no matching
      account/access and no clear sign anything went wrong.
    - **Deleting a minister removes them from the Entra group, but
      deliberately never touches their Entra account** (`deleteMinister()`
      / `removeMinisterFromEntraGroup()`, added 2026-09-27, same day). This
      is an explicit choice, not an oversight: at least one person on this
      roster is also a church employee, so a roster deletion must never
      disable or delete their actual Microsoft 365 account — revoking
      group membership (their portal access) is the only thing a roster
      change should ever be able to do to their account.
      `removeMinisterFromEntraGroup()` resolves the user's directory object
      id first (Graph's `DELETE /groups/{id}/members/{id}/$ref` needs that,
      not a UPN). Unlike account creation above, a failed group removal
      does **not** block the roster deletion — it still proceeds, with an
      `alert()` telling the admin the person may still have portal access
      and to remove them from the group by hand. Blocking here would trap
      the admin unable to remove someone from the roster over a transient
      API failure, which is worse than the leftover-access edge case it
      would prevent. Note this is deliberately narrower than the
      Active/Inactive toggle elsewhere on this tab, which does not touch
      group membership at all — only an actual roster **deletion** revokes
      portal access today.
- **Changes tab: Recent = the five most recent versions, Archive =
  everything older** (2026-09-29, at the user's request; **supersedes**
  the earlier rule that `CHANGE_LOG` is emptied on every promotion and
  holds only unpromoted work). The user's rule went through three steps
  in one day: production doesn't need Recent/Archive → keep the past two
  days on Recent → "going forward, the five most recent versions." So at
  each promotion, add the new release's entry to the top of `CHANGE_LOG`,
  then move anything beyond the newest **five** entries to the top of
  `CHANGE_LOG_ARCHIVE`. Count entries (one per version), not days. The
  help text is neutral wording ("The five most recent versions") because
  production shows it too. `renderChangeLog()` still hides the sub-tab switch and
  shows one full list whenever `CHANGE_LOG` is empty, as a fallback.
  Runtime behavior, not a preview/production code fork, since `index.html`
  is a wholesale copy of `preview/index.html`.
- **Waiting List vs Pre-Intake** (2026-11-23.2, at Andrew's request): Schedule & Planning's filter tabs are All / Tentative / Waiting / Pre-Intake. Unplaced candidates with a *linked* intake form that has `submittedAt` (`submittedIntakeOf(s)`; a name-match suggestion does not count) are the Waiting List (`#unplacedList`); anyone who has already had a session (`hadSessionAlready(s)`: another non-Waiting, non-group session with the same name that is Completed or dated today or earlier) is also Waiting List, form or not (2026-11-25.3, Andrew); `onWaitingList(s)` combines both; everyone else is Pre-Intake (`#preIntakeList`); both render through `renderCandidateCards()`. `daysWaiting()` counts from the linked form's submitted date for Waiting List, from `added` (item created) for Pre-Intake. Pre-Intake cards have a manual "Mark link sent" / "Link sent <date>" toggle (`toggleIntakeLinkSent()`), stored in an optional hand-made PrayerSessions column **IntakeLinkSentAt** (Date; written as local midnight like BlackoutDate, read by date part, `intakeLinkSentColumnReady` via `/columns`; memory-only until it exists, with a note on the card). Slot candidate pickers still offer both groups.
- **Waiting-list (Unplaced Candidates) cards are collapsible** (2026-09-30,
  at the user's request): `renderUnplacedCandidates()` renders each entry
  through the shared `groupRow()`/`openState()` accordion (key `wl-<id>`)
  instead of a fixed `.prospect-card`. Collapsed = name, "Session #N", the
  Priority/Contacted/same-sex tags and "Waiting N days"; expanded =
  contact info, notes, `renderIntakeLinkBlock()` and the Contact/Flag
  Priority/Edit/Delete toolbar (unchanged buttons). Starts collapsed;
  open state survives re-renders. Priority keeps its orange left edge via
  `.group.wl-priority`. The legacy unlinked Planning tab still uses
  `.prospect-card` (dead code, untouched).
- **Standalone demo with invented data** (`demo/`, 2026-10-01, at the
  user's request — they want to demo the tool but the real data is
  private): live at `https://FPHM2026.github.io/prayer-scheduler/demo/`.
  `demo/index.html` is the *real* admin app (a generated copy of
  `preview/index.html`), not a re-implementation, so it behaves exactly
  like the tool. `demo/demo-mock.js` loads in place of the MSAL script and
  (1) fakes MSAL so it's always "signed in" as an invented "Demo Admin",
  and (2) replaces `window.fetch` for `graph.microsoft.com` with an
  in-memory fake of the SharePoint lists the app uses, seeded with
  **entirely made-up** ministers, recipients, ~80 completed sessions across
  the year, upcoming/waiting sessions, slots (open/tentative/booked),
  blackouts and intake forms (seeded RNG, dates relative to today). Edits
  work but live only in memory — a reload resets everything; nothing is
  saved or sent (other hosts, e.g. the WhatsApp Worker, are stubbed to a
  fake "ok", and the Open Intake Form link is disabled so nobody posts to
  the real intake Worker). **To refresh the demo after changing the app:
  `node demo/build-demo.mjs`, then commit `demo/index.html` and
  `demo/my-fphm.html`** — the script
  makes exactly four edits to the copy (swap MSAL tag, DEMO banner,
  disable intake link, title) and throws if the MSAL tag moves. `demo/` is
  one folder deep like `preview/`, so the `../js/` paths work unchanged.
  If a new SharePoint column/list is added to the app, add it to
  `demo-mock.js`'s `lists` too or the demo will show it empty.
  **2027-01-01 (Andrew, to test monthly summary Part 2):** the build is now
  `node demo/build-demo.mjs` (the .ps1 just calls it) and also writes
  `demo/my-fphm.html`, a copy of `portal/index.html` signed in as the
  invented minister Grace Hamilton (`<script src="demo-mock.js"
  data-as="minister">`; redirect goes to the demo Scheduler, no manifest/
  service worker). The mock fixes the clock at **April 15, 2027**
  (`DemoDate` replaces `window.Date`) so 2027 has Jan–Mar data; the generic
  random Freedom Sessions are now last year, and a hand-made 2027 set
  (`person({...})`) covers every Part 2 case: each campus, old-format
  Yes/No church answers, another church, no church, church not answered,
  no intake form, sex not recorded, intake linked on Session #2, a follow-up
  without PreviousSessionId (Milo Brandt, found by name), a 2026 first
  session (Harvey Lyle), no intake call, unsure, no notes, all three
  deliverance outcomes. Intake call + step-by-step Session Notes schemas
  and notes (with `received`) are seeded; My FPHM gets fake messages. The
  `demo-static` entry in `.claude/launch.json` serves the repo root on
  port 8814 for local checks.
- **Reports: monthly Unique Recipients are a first-session cohort**
  (2026-09-30, at the user's request): in the year row's monthly
  breakdown, a recipient is counted once, in the month of their *first*
  Completed session within that year's range, so the months sum to the
  year's Unique Recipients (user's real data: 43 for 2026). Previously each
  month counted its own distinct recipients, overshooting the year.
  `reportCohortSplitByMonth()` builds this; first-time/follow-up use the
  year row's rule (any Follow-up session in the year ⇒ Follow-up), so those
  columns sum to the year's too. Sessions and Hours stay genuinely
  per-month. Applied to both `reportMonthRows()` and each minister's own
  drill-down (`reportMinisterMonthRows()`, cohort scoped to that
  minister's sessions). Test only until promoted.
- **New / Returning replaces First-time / Follow-up** (2026-11-12, at the
  user's request, production 2026-11-12.1; portal live): the Completed
  Sessions card, Reports (year, month, minister, minister-month, Total rows)
  and My FPHM's Completed card split Unique Recipients by
  `splitNewReturning(list, periodFrom)`: NEW if the recipient's first-ever
  completed Freedom Session (`recipientFirstEverDates()`, any team, Drop-in/
  Training excluded, name-matched) is on/after the period start, else
  RETURNING. Uses dates, never the saved ApptType. Lifetime = all new.
  Verified on real data: 2026 YTD 38/12, 2025 20/2 (to Nov 12), lifetime 65.
  The waiting-list first-time/follow-up tiles are unchanged (different idea).
- **Sign Out asks "Sign out or switch user?"** (2026-09-30, at the user's
  request, both `preview/index.html` and `portal/index.html`): the header
  button still just says "Sign Out" (the user briefly had it relabeled
  "Sign Out / Switch User", then preferred the plain label plus a prompt).
  Clicking it opens `#signOutModal` — Cancel / Switch User / Sign Out.
  **Microsoft has no single prompt that offers both choices**, so this
  dialog is the app's own; both buttons call `doSignOut(switchUser)`.
  Sign Out uses `logoutPopup()`. **Switch User does not sign out first**: it
  calls `loginPopup({prompt:'select_account'})` directly from the click so
  Microsoft's account picker appears immediately, then
  `setActiveAccount()` + `location.reload()` so the whole app restarts as
  the chosen user (cancelling the picker just leaves you signed in).
  History: the first version signed out and set a one-shot flag so the
  *next* Sign In click would show the picker — the user rejected that
  ("just signed me out and I had to click the orange button"). It can't
  simply chain a second popup after `logoutPopup()` either, since a popup
  opened after an `await` is no longer a user gesture and gets blocked.
  **Dialog layout** (user feedback, same day): an X in the top-right is
  Cancel (no Cancel button), "Switch User" is a plain text link
  (`.link-btn`, secondary), "Sign Out" is the one primary button — the
  first three-button row was misaligned. **Redirect-loop bug found live
  2026-09-30**: switching from a minister to an admin account on the
  portal bounced Scheduler→portal→Scheduler forever. Cause: after the
  switch both accounts were cached; the portal (live, new code) used the
  active account, but the *production Scheduler* still had the old
  `accounts[0]` logic, picked the minister, and redirected back to the
  portal. Fixes: (1) Switch User now calls `clearCache({account:old})`
  *before* `setActiveAccount(new)` so only one account remains cached, which
  also protects any page still running old logic; (2) loop guards — each
  side records a `sessionStorage` timestamp (`fphm_to_scheduler` /
  `fphm_to_portal`) before redirecting, and if it's bounced back within
  20s it stops, clears the cached sign-in and shows a message instead.
  The production Scheduler doesn't have change (2) or the
  `getActiveAccount()` init below until the next promotion.
  `init()` now uses `msalInstance.getActiveAccount() || accounts[0]`
  (both sign-in paths call `setActiveAccount`), because after a switch the
  cache holds two accounts and `accounts[0]` would be the old one. Admin
  app is Test only; the portal deploys live.
- **"Added by admin" label on blackout dates** (2026-09-29, at the user's
  request so a minister can tell an admin created an entry): both
  `listItems()` copies now carry `_createdByEmail` from Graph's
  `createdBy.user.email` (no SharePoint schema change — it's item
  metadata). `blackoutAddedByAdmin(d)` (in `portal/index.html` and
  `preview/index.html`) says admin-added when that creator differs from
  the minister's own sign-in email; a blank creator email is **never**
  labeled, since a missed label is better than falsely telling someone an
  admin made their entry. Label shows in the portal's time-off list and on
  the admin Blackout Dates tab. **Edit/Delete were deliberately left
  alone**: the user first asked to lock them for admin-added blackouts,
  then agreed that would make a mistaken "All Ministers" blackout
  impossible to remove in-app, and chose label-only. Untested against real
  data: if `createdBy.user.email` differs from a minister's UPN
  (e.g. alias/mailbox address), their own entries could be wrongly
  labeled — check with a real minister account.
- **Header layout: button + caption containers** (2026-09-29, at the
  user's request; deliberately **not** in the Changes tab, per the user):
  "Data as of …" now sits *under* Refresh Data and "Signed in as …" under
  Sign Out, at every viewport (the old `header .who` desktop-only rule is
  gone). Each button and its caption share a `.hdr-action` container —
  `inline-flex` column, `align-items:stretch`, caption `white-space:nowrap`
  — so the container shrink-wraps its contents: a long sign-in name widens
  the container (and the button above it) instead of wrapping or pushing
  onto a new line; only whole containers wrap if the row runs out of room.
  On mobile (<640px) the version number moves into the title's row,
  right-justified (`.hdr-title` flex row); at 640px+ it stays under the
  title as before.
- **Header "Refresh Data" button** (`#btnRefreshData`,
  `refreshDataKeepingPlace()`, added 2026-09-29, at the user's request —
  data that ministers submit (availability, blackouts, confirmations,
  intake forms) only appeared after a full browser reload, which also
  dumped the admin back on the default tab): re-runs `loadAll()` in
  place. `renderAll()` re-renders each tab's lists but never calls
  `switchTab()`, so the current tab is kept. **Manual, deliberately not an
  auto-refresh timer** — the user's explicit concern was not interrupting
  an admin mid-planning. It refuses to run while any `.modal-bg.open` is
  showing (toast explains why), so a refresh can't shift things under an
  in-progress edit; the Form Editor's unsaved draft is separately
  protected by `schemaDirty` in `loadAll()`. `loadAll()` also stamps
  `#lastRefreshed` ("Data as of 2:41 PM") on every load, including
  post-save reloads, so the header always shows how fresh the data is.
  The older "Refresh" button inside the unlinked legacy Schedule panel
  (`#btnRefresh`) is untouched. Labeled text button per the
  no-icon-only rule. Promoted to production 2026-09-29 (version
  2026-09-29.10) along with that day's other Test work.
- **Info icon fused onto controls with non-obvious behavior** (`.split-btn`/
  `.split-btn-main`/`.split-btn-info`, `#infoModal`,
  `openInfoModal()`/`closeInfoModal()`, added 2026-09-29, at the user's
  request — "it would be nice for me not to have to remember what it
  actually does," starting with "+ Quick Add Slots"): a 16x16 (i) icon
  sits fused onto the right edge of the button it explains, so the pair
  reads as **one** button with an info corner, not two separate controls.
  Two real `<button>`s share one visual shell — background/border-radius
  live on the `.split-btn` wrapper, not on either button, with a subtle
  1px divider between them — so tapping the left/main area runs the
  button's normal action exactly as before, while tapping just the icon
  (`event.stopPropagation()` on its own `onclick`) opens `#infoModal`
  instead, a centered, **full-viewport-width** modal (`style="max-width:
  none"` overrides the shared `.modal` class's 560px cap — every *other*
  modal in the app keeps that cap; this is the one deliberate exception)
  showing a plain-language explanation, closed via its own Close button,
  clicking the backdrop, or Escape — all for free, reusing the exact same
  `.modal-bg`/`.open` convention every other modal here already uses.
  **This is a deliberate, explicit exception to the no-icon-only-controls
  rule above**: the (i) icon has no visible text label of its own (just
  `aria-label`/`title`) because it's a secondary hit-target fused into an
  already-labeled control, not a standalone button — the user asked for
  exactly this shape.
  **Design history**: went through three shapes the same day before
  landing here — a hover/title-tooltip was rejected first (hover doesn't
  work on touch, same reasoning as the no-icon-only-controls rule); then a
  tap-to-toggle *inline* popover box had its own mobile bug (floated over
  the next toolbar button instead of pushing it down), replaced by a
  labeled "What's this?" button sitting on its own line under the main
  button; the user didn't like that shape either ("doesn't look like one
  button") and asked for this fused split-button instead, which is what's
  live now. Only applied to Quick Add Slots so far — the user asked to
  identify buttons with "complex logic" generally; rather than guess the
  full list unprompted, more candidates (Remove Unused Slots, the "All
  Ministers" blackout option, Archive vs. Delete on Intake Forms, Reports'
  Generate, the Drop-in/Training quick-add buttons) are pending the user's
  own list of what actually needs explaining, not a blanket sweep.
- **Minister attendance confirmation/decline** (added and promoted to
  production 2026-09-27, `portal/index.html` + `preview/index.html`/
  `index.html` — see `ConfirmedMinisterIDs`/`DeclinedMinisterIDs` in the
  schema section above): a Scheduled session's card on a minister's own
  portal schedule shows a bright orange primary "I'm coming to this
  session" button and a secondary "I can't make it" button (`.btn`
  matching the design system's primary-action color) when they haven't
  responded yet. Once they pick one, that button becomes its own
  undo-labeled state — "✓ You're confirmed — tap to undo" (secondary) or
  "✗ You declined — tap to undo" (`.btn.danger`) — and the other option
  disappears; `setMyAttendance(sessionId, 'confirmed'|'declined')` fully
  reversible either way, per explicit request (plans change, in either
  direction). Confirmed and declined are mutually exclusive — setting one
  always clears the other — and only ever write the *signed-in* minister's
  own id; the buttons only render at all when the session is actually
  assigned to them (`s.ministers.find(m=>m.id===me.id)`). Decline
  (`DeclinedMinisterIDs`) was added as a follow-up the same day, right
  after confirm shipped, at the user's request.
  `ministerNamesOf()` — shared logic duplicated in `portal/index.html` and
  `preview/index.html`, same as everywhere else minister names get
  rendered — appends a plain-text ` ✓` after a confirmed minister's name,
  or ` ✗` after a declined one. Deliberately plain text, not an HTML/SVG
  icon: every caller wraps the result in `escapeHtml()`. This makes a
  minister's response visible in three places at once: their own portal
  card, their co-assigned minister(s)' portal cards (so a team can see who
  else is actually coming, at the user's explicit request), and every
  session listing in the admin Scheduler. **Also requires ministers to
  have Contribute access to PrayerSessions** (upgraded from Read — a
  manual SharePoint permission change, confirmed live 2026-09-27 after the
  write initially failed 403 with only Read access; same category as the
  Contribute access ministers already have on BlackoutDates). Promoted to
  production `index.html` the same day, after live verification with the
  new column(s) and the permission change in place.
- Blackout Dates tab: grouped by minister, soonest first, Add/Edit modal with
  a single-date/date-range toggle (writes BlackoutDate + EndDate), edit/delete
  per entry
  - **"All Ministers" bulk option on Add (not Edit)** (`populateBlackoutMinisterSelect()`/
    `saveBlackout()`, added 2026-09-28, at the user's request: "if I blackout
    Tuesday Sept 29 and add Quick Slots, no quick slots would be created"):
    picking "— All Ministers (blocks this date entirely) —" writes one
    ordinary per-minister BlackoutDates row for every currently-Active
    minister, same date/range/notes — **not** a special record type or a
    new SharePoint column. This works because `capacityForDate()` (used by
    Quick Add Slots) already computed `Math.floor(available.length/2)` off
    "every Active minister not blacked out that day" — once that set is
    empty, capacity was already 0, Quick Add Slots already added nothing.
    The only gap being closed here is the one-click UX; the actual
    blackout-awareness in slot generation already existed and needed no
    code change. Only offered when adding a brand-new blackout — there's
    no coherent "switch to All Ministers" action on an existing
    single-minister row, so it's not in the dropdown when editing one.
    **Known tradeoff**: since these are N ordinary rows, not one shared
    flag, a minister added or reactivated *after* an "All Ministers"
    blackout was created won't automatically be covered by it — that date
    would show capacity again once the new/returning minister is counted
    as available. Acceptable for a one-time event (holiday, building
    closure) decided close to the date; if this becomes a real problem,
    revisit as a genuine shared/global blackout concept instead.
- **Reports tab: REMOVED 2026-12-09.9** (Andrew: "We will just use the statistics tab"). Nav button, `#panel-reports`, `generateReport()` and every `report*`/`REPORT_*` helper are gone from index.html/preview/demo; nothing else used them. The notes below describe the removed code, kept for history (git has it before 2026-12-09.9). Reports tab (added 2026-09-19; real report content added 2026-09-21,
  corrected the same day against the actual punch-list spec — see
  "Style/tone notes" below on checking the punch-list artifact first): a
  date range picker only — no report-type picker, since
  one Generate always produces all three types together. Date-range presets
  (This Year, Last Year, Last Year + This Year, All Time — same
  `.range-preset` pattern Quick Add Slots uses) fill the From/To fields
  without typing; "Last Year + This Year" (swapped in for the original
  "Last 3 Years" on 2026-09-24 at the user's request — an earlier attempt
  the same day, "Last Year to Date" meaning just last year's own YTD
  slice, wasn't what was wanted) is Jan 1 of last year through *today*,
  covering all of last year plus this year to date in one range — a
  multi-year range, so it also triggers the Total row described below.
  Generate computes against the live `sessions`/`ministers`
  already loaded (Completed only — same retrospective convention
  `completedStats()` uses) and opens a standalone, printable page in a new
  tab (Blob + `window.open`, not a `data:` URI — more reliable across
  browsers for a full HTML document); the new tab has no access back into
  the app, so every number is baked into plain HTML before it opens,
  nothing there re-fetches or recomputes anything.
  - **Three distinct sections on one page** — Freedom Sessions, Sunday
    Drop-In, Training — stacked, never merged, since their totals are kept
    intentionally separate.
  - **Each section is a year-by-year table**, not cards/tiles, newest year
    first: one row per calendar year touched by the chosen range (a partial
    first/last year only counts what's actually in range), Sessions, and
    (Freedom Sessions only) Unique Recipients / First-time / Follow-up
    columns (same per-*recipient*, not per-session, classification
    `completedStats()` uses); Drop-In and Training skip those three — every
    occurrence shares one literal recipName ("Sunday Drop-In"/"Training"),
    so there's no individual-recipient concept to split. A trailing **Hours**
    column (added 2026-09-24) totals `durationHours()` once per *session* in
    that year — not per minister on it, so it isn't the same number as the
    minister-table's own Hours column further down, which sums per minister
    and double-counts a session for every minister who was on it. This is
    "how much ministry time happened," not "how much time any one minister
    gave."
    - **No running-total column.** Shipped one earlier on 2026-09-24
      (shaded background, bold, cumulative from 0 at the start of the
      report's range) then removed it the same day — the shading meant to
      set it apart from the plain Sessions column just read as confusing,
      and the user asked for it gone outright rather than restyled.
    - **A "Total" row instead, only when the range spans more than one
      year** (added 2026-09-24): a single non-expandable `<tr
      class="total-row">` appended after the last (oldest) year, shaded
      like the old running-total column was, with the whole range's own
      Sessions/recipient-split/Hours — computed fresh from the *entire*
      from/to session list via `reportSessionsFor()`/`reportRecipientSplit()`,
      not summed from the per-year rows, so a recipient who shows up in two
      different years is still counted once in Unique Recipients rather
      than twice. A single-year (or partial-year) range shows no Total row
      at all, since it would just repeat that one year's own numbers.
  - **Click a year row to expand it** (added 2026-09-24) into month rows
    **in that same year-table** (one `<tr class="month-row">` per month,
    January through the current month for the current year — including
    that month while still partial, not padded out with months that
    haven't happened), each filling in the *same columns* the year row has
    (Sessions, and for Freedom Sessions also Unique Recipients/First-time/
    Follow-up) rather than a separate nested mini-table off to the side.
    Directly underneath the year row — its own `<tr class="detail-row
    minister-section-row">`, always visible, never hidden behind
    expanding the year's months first (changed 2026-09-27 at the user's
    request — it wasn't clear whose minister breakdown you were looking
    at when you had to open the year to even find the toggle) — sits that
    year's own "Show minister breakdown for {year}" toggle, explicit year
    number included in the label for the same reason. Deliberately **not**
    one breakdown merged across the whole selected range; a multi-year
    range repeats Year → its Ministers → next Year → its Ministers, a
    subtle top border on the minister row marking it as belonging to the
    year above rather than blending into the row below. The year row's
    own `data-group="y-{type}-{year}"` toggle (`toggleGroup(id)`) now
    covers *only* the month rows — the minister row isn't in that group
    and keeps whatever open/closed state the admin left it in regardless
    of the year being expanded or collapsed (including via the "Expand/
    Collapse All Years" buttons, which likewise never touch it).
    - **The minister breakdown itself stays a separate nested `<table
      class="minister-table">`** (tried folding it into the year-table's
      own rows on 2026-09-24 — reverted the same day: the user wanted the
      minister list visually separated as its own sub-table, not blended
      into the year rows). It's themed with the exact same palette as the
      year-table (`#f1ede4` border color, uppercase `#6b6b6b` header
      treatment, `#aa5a3c` chevron) instead of the slightly muted sub-table
      colors it originally shipped with, so it reads as the same table
      family even though it's structurally its own `<table>`. Columns:
      Sessions, then — for Freedom Sessions only — the same **Unique
      Recipients/First-time/Follow-up** split the top-level year/month
      rows show (added 2026-09-24, computed from just that minister's own
      sessions via `reportRecipientSplit()`, not the whole year's list),
      then **As Lead** and **Hours** (`durationHours()` summed — a
      session's full duration credited to everyone on it, not divided
      among them) — As Lead stays even on Freedom Sessions where the
      recipient-split columns are also present, it's never replaced by
      them. Tags anyone whose current PrayerMinisters Status isn't Active
      with a small "Inactive" label (the breakdown includes everyone with
      a session in that year regardless of current roster status). Each
      *minister* row is itself click-to-expand (single-row `toggleRow(id)`,
      not `toggleGroup`) into their own month-by-month numbers — a small
      nested `<table class="month-table">` with the same column set as the
      minister row itself (Sessions, the Freedom-Sessions-only recipient
      split, As Lead, Hours) — one structural level further down since
      it's inside an already-separate table.
    - The page's own Print button removes `hidden` from every collapsed
      element before calling `window.print()` — collapsed content doesn't
      print, so this is load-bearing, not cosmetic; re-verified against
      the full nesting (year → month rows in-table; year → minister
      toggle → minister-table rows → each minister's own month-table)
      after the minister breakdown moved back out to its own table.
  - Each section shows its own empty-state row when it has no completed
    sessions in range, rather than a misleading all-zeros table.
  - **Mobile: every table scrolls horizontally within its own card**
    (added 2026-09-24, `.table-scroll` div wrapping each `<table>`, plus a
    `min-width` on the table itself so columns keep their natural width
    instead of getting squeezed illegibly thin) — a Freedom Sessions
    year-table can run 7 columns and the minister-table 8, too wide for a
    phone screen no matter how tight the padding gets, and it was
    overflowing past the card's right edge before this. Also added a
    `<meta name="viewport" content="width=device-width, initial-scale=1">`
    to the generated report's own `<head>` (it had none — without it a
    phone renders the page at a zoomed-out desktop-width viewport instead
    of actual screen width), and a `@media (max-width:640px)` block that
    trims the card's own padding and the drill-down indentation so more
    of that limited width goes to content.
  - **Gotcha hit while building this**: the generated report page embeds
    its own `<script>...<\/script>` (for `toggleRow`) inside the *main
    app's* template-literal string. Writing a literal `</script>` inside
    that string — even though it's just string content to the JS parser —
    makes the **browser's HTML tokenizer** end the outer `<script>` tag
    right there, since HTML parsing doesn't know about JS string
    boundaries; everything after it in the file silently stops being
    treated as script. Must stay written as `<\/script>` (or equivalent)
    wherever a literal `</script>` needs to appear inside a `<script>`
    block's own source text. See "Known gotchas" #14.
  - **Not built, still a real option**: Location is a clean, trustworthy
    report dimension now (an admin-managed list via Settings, not free
    text) — "sessions by location" as an optional breakdown/filter is
    reasonable to add later, just wasn't part of this pass.
- **Settings tab** (added 2026-09-19): admin-only configuration, no code
  changes needed, backed by a new `TimeWindows` SharePoint list (see schema
  below). Three sub-tabs:
  - *Quick Slots*: two cards — **Default Days** (which weekdays have a
    default Freedom Session window and what time each runs; add/edit/remove
    a day; feeds both the session form's quick-select button and Quick Add
    Slots' own day-chip defaults) and **Sunday Drop-In** (default Start/End
    Time + Location for Drop-In slots and sessions, singleton row).
  - *Locations*: add/delete locations that feed the location dropdown
    elsewhere. Deletion is allowed even if a location is in use (with a
    confirmation) — existing sessions keep displaying their original
    location name via a `locationRawName` fallback captured at load time,
    since the live id-based lookup would otherwise go blank once the
    location's gone.
  - *Sessions*: the default location used when creating a brand-new session
    before a room has been decided (singleton row; falls back to "To Be
    Determined" by name, then the first location, if unconfigured).
- Sign Out button (added after a multi-user bug — see "Known gotchas")
- SVG icons instead of emoji for actions, keyboard-accessible minister
  selection (tabindex + Enter/Space), visible focus rings

## Minister portal (`/portal/`)
A second, deliberately small single-file app (`portal/index.html`) for prayer
ministers themselves — "my upcoming sessions" (read-only) and "my time off"
(add/edit/delete their own BlackoutDates entries). Supersedes the earlier
"Forms + Power Automate, no accounts" idea below — instead, each minister
gets their own **unlicensed** Entra ID account (a directory identity, no
M365 seat cost) so they can sign in for real.

- **Same Azure AD app registration** as the main scheduler (same Client ID) —
  a second registration isn't needed. Delegated Graph permissions only ever
  allow what the *signed-in user's own SharePoint permissions* allow, so a
  minister account with restricted SharePoint access genuinely can't read or
  write more than it's been granted, even though the app itself still
  requests the same broad `Sites.ReadWrite.All`. The real access boundary is
  SharePoint's own list-level permissions, granted to the "Prayer
  Ministers" **Entra security group** (`ENTRA_MINISTERS_GROUP_ID`, see
  gotcha below — group *membership* is automated as of 2026-09-27, but
  those SharePoint permission grants themselves are still configured
  directly in SharePoint, not in this code or in Entra):
  - PrayerMinisters: Read (lets the portal resolve "which minister is this"
    by matching sign-in email, and show co-minister names on a session)
  - PrayerSessions: Read (SharePoint can't restrict "only sessions you're
    assigned to" — item-level permissions key off who *created* the item,
    and staff create every session, so ministers can technically read the
    full upcoming schedule; the portal's own UI just filters to theirs)
  - BlackoutDates: Contribute. Item-level "Read"/"Create and edit" were
    originally set to "items created by the user," intending SharePoint
    itself to enforce "ministers only see/manage their own time off" — this
    turned out **not to be reliably honored via Microsoft Graph** even for
    Full Control users (see gotcha #11), so both were relaxed to "all
    items." The "only your own" UX is now entirely client-side filtering in
    both apps, not a SharePoint-enforced boundary — an accepted tradeoff,
    not a hard security guarantee.
  - Locations: no access needed (LocationName is already plain text on the
    session item)
- Needs its own redirect URI on the same app registration, under the
  **Single-page application** platform specifically (see gotcha #8):
  `https://FPHM2026.github.io/prayer-scheduler/portal/`
- **Identity matching**: the signed-in account's email (`account.username`)
  must exactly match (case-insensitive) that minister's **SignInEmail**
  field in PrayerMinisters — not the Email field, which is their real
  contact address and is never touched by this matching — or the portal
  shows a "couldn't find your profile" message instead of a broken page.
  Set SignInEmail from the main app's Add/Edit Minister form when creating
  a minister's Entra account.
- **Creating the actual Entra account, adding it to the "Prayer Ministers"
  Entra group, and resetting an existing account's password are all
  automatable from Add/Edit Minister** (added and promoted to production
  2026-09-27 — see "Add/Edit Minister can create and manage the actual
  sign-in account" under "Features implemented" above), for whichever
  admin's own signed-in account holds a role that can manage users AND
  is an owner of (or otherwise permitted to manage membership of) the
  `ENTRA_MINISTERS_GROUP_ID` group. Two manual, one-time setup steps still
  have to happen outside this repo before that works at all:
  1. **Grant admin consent for THREE delegated Microsoft Graph scopes** on
     the Scheduler's Azure AD app registration (Client ID
     `549f5207-d7f8-4924-9bde-30532d90c1d2`) — Entra admin center → App
     registrations → this app → API permissions → Add a permission →
     Microsoft Graph → Delegated → add `User.ReadWrite.All`,
     `Directory.AccessAsUser.All` (see "Features implemented" above for why
     account creation alone doesn't need this one but password resets do),
     and `GroupMember.ReadWrite.All` (needed to add/remove the Entra group's
     membership) → **Grant admin consent for [tenant]** once, covering all
     three (same Global-Admin-or-equivalent requirement as the original
     `Sites.ReadWrite.All` consent, gotcha #7).
  2. **Point the SharePoint site's permissions at the Entra group** instead
     of (or in addition to) any individual users — the site's actual
     access grant has to go to `ENTRA_MINISTERS_GROUP_ID` for group
     membership to mean anything; this is a normal SharePoint "Advanced
     permissions settings" change, not something this app can do.

  No SharePoint schema change is needed for any of this (the password is
  never stored — see above). With both steps done, adding a minister to
  the team really is just filling out the form — no manual group step left
  afterward, and (unlike the classic-SharePoint-group version this
  replaced) no multi-minute wait either.
- **Sign-in redirect, both directions**: whichever of the two apps you sign
  into, a mismatched account gets redirected to the other one instead of
  landing somewhere with nothing useful for them. Neither check is a
  security control — SharePoint/Entra group permissions remain the real
  access boundary — this is purely a UX nicety so one URL can be handed out
  to everyone and they land in the right place.
  - **Scheduler → Portal** (production, in `index.html`): a minister who
    signs into the *main scheduler* gets redirected straight to `/portal/`
    instead of landing in the admin UI. `afterSignIn()` checks the
    signed-in account's email against every minister's SignInEmail right
    after resolving the SharePoint site, before ever showing the admin UI;
    a match redirects via `window.location.href` (relative `portal/`
    path), no match proceeds into the admin app as normal.
  - **Portal → Scheduler** (`portal/index.html`, added 2026-09-27 at the
    user's request — previously an admin who signed into the portal by
    mistake had to sign out and separately sign into the Scheduler):
    mirrors the check above in reverse. The portal's own `afterSignIn()`
    resolves the site/lists, checks the signed-in account's email against
    every minister's SignInEmail, and redirects to `../` (the Scheduler)
    on NO match, before ever showing the portal UI — same
    resolve-then-check-then-redirect shape as the Scheduler's own version,
    including its `#loadError` limitation (that element lives inside the
    still-hidden main UI, so an error from `resolveSiteAndLists()` itself,
    before the redirect check even runs, is written somewhere not yet
    visible — a pre-existing quirk in the Scheduler's version too,
    deliberately mirrored rather than fixed here as an unrelated change).

### Portal UI (mirrors the main app's component style)
Three tabs — Schedule, Completed Sessions, Blackout Dates — reusing the main
app's accordion-card/bottom-sheet-modal CSS verbatim so the two apps feel
like one product, not two:
- Schedule / Completed Sessions: same grouped-by-recipient cards as the main
  app, filtered to sessions the signed-in minister is assigned to; Schedule
  has an Upcoming/All/Past range filter, both have search (with a clear-×
  button, same as every search field in both apps).
- Blackout Dates: minister manages their own time off (add/edit/delete),
  with an Upcoming/All/Past range filter defaulting to Upcoming so old time
  off doesn't clutter the default view — a range entry still in progress
  (started before today, ends after) stays classified as Upcoming until its
  whole span is behind today. The "Next unavailable" summary always reflects
  the true next upcoming entry regardless of which range is currently being
  browsed below it.

## Intake Forms (`/intake/`, `js/formConfig.js` + `js/formEngine.js`)
Digital replacement for the ministry's old Microsoft Forms intake
questionnaire — 88 questions across 17 sections, with real branching logic
(marital status swaps in a whole different sub-section; ~20 "if Yes, please
explain" conditionals) reverse-engineered from the original form. Originally
built as a separate project/repo (`FPHM Intake Form`), merged into this repo
2026-09-24 once it became clear intake responses needed to be visible from
both the staff scheduler and the minister portal, matched to a recipient's
existing session history.

- **`js/formConfig.js`** holds the HARDCODED DEFAULT question schema —
  used only as a fallback if the live schema (see below) can't be fetched
  (Worker unreachable, malformed data). As of 2026-09-25 it is **not**
  the actual source of truth anymore: staff edit questions live through
  the "Edit Intake Questions" tab (`preview/index.html`), which writes to
  the `IntakeFormSchema` SharePoint list, not this file. The shape
  (`visibleIf: {id, equals/in/includes/notEquals}` on a question or a
  whole section, mirroring how the marital-status sub-sections work) is
  unchanged and still documented in this file's own header comment — the
  live editor produces schemas in exactly this shape, and the fallback
  needs to stay structurally compatible with whatever the editor can
  produce. Every app that touches intake data (`intake/index.html`,
  `index.html`, `preview/index.html`, `portal/index.html`) loads it via
  `<script src="../js/formConfig.js">` — a deliberate, sole exception to
  this repo's "single self-contained file" convention, since duplicating 88
  questions across four files would directly defeat "one place to edit
  questions."
- **`js/formEngine.js`** — shared visibility/validation logic plus
  `FPHM.renderResponsesHtml(responses)`, which every intake-answer view
  (public print/PDF, staff detail, minister modal) calls to turn a stored
  `responses` object into the same formatted HTML, styled by the `.ans-*`
  CSS rules each app defines locally (matching its own palette). Both
  print consumers (`intake/index.html`'s own `#printArea`, and
  `preview/index.html`'s Intake Forms tab detail view) give `.ans-row` a
  print-only two-column layout (added 2026-09-26) - a narrow ~30% label
  column plus a wide answer column, since a long free-text answer wraps
  far more than its label does, and stacking label-above-answer (the
  on-screen layout, unchanged) used noticeably more vertical space and
  pushed the printout to more pages than it needed. This also defined
  `.no-print`/`@media print` for `preview/index.html`'s main app for the
  first time - the `no-print` class was already sprinkled through its
  markup (including on `openIntakeDetail`'s own toolbar) but had never
  actually done anything outside the separate Reports-generator page,
  since no CSS rule for it existed there. Every
  internal reference to `SECTIONS` reads `window.FPHM_INTAKE_CONFIG.SECTIONS`
  live on each call rather than a value captured once at load time — this
  is what actually makes the live-schema override below work: swapping
  `window.FPHM_INTAKE_CONFIG` after this script has already run takes
  effect on the very next render, no reload needed. `FPHM.applyLiveSchema
  (schema)` does that swap (accepts a parsed object or a JSON string, throws
  if it doesn't look like a real schema so a caller can catch it and keep
  the hardcoded default instead of rendering a broken form).
- **Live schema loading (staff-editable, added 2026-09-25)** — the actual
  question schema lives in the `IntakeFormSchema` SharePoint list (see
  above), not in code. Each app fetches it differently, matching how it
  already talks to SharePoint elsewhere: `intake/index.html` calls
  `fetchLiveSchema()` in `boot()`, which hits the Worker's `GET
  /api/intake/schema` (the Worker caches the parsed schema in memory for 5
  minutes per warm isolate — a saved edit can take up to that long to
  reach a given edge location, not instant); `preview/index.html`/
  `index.html`/`portal/index.html` fetch it as just another list via their
  existing delegated Graph session in `loadAll()`, no new permission
  needed. All three call `FPHM.applyLiveSchema()` on success and silently
  keep the `js/formConfig.js` default on failure — same offline-tolerant
  philosophy as everything else here. `INTRO_TEXT`/`LIABILITY_TEXT` in
  `intake/index.html` are read via `introText()`/`liabilityText()`
  functions rather than a destructured constant, for the same
  live-override reason as `formEngine.js`'s `SECTIONS`.
- **Location note (2026-09-29, at the user's request): the questions
  editor is now the "Edit Questions" sub-tab of Intake Forms**
  (`data-intakestatus="Questions"`), moved out of a Settings sub-tab
  (`settingsIntakeQuestionsView`/`intakequestions` are gone). It reuses
  the identical element ids (`formEditorSections`, `btnFormEditorSave`,
  …) so the editor JS is untouched; `renderIntake()` treats "Questions" as
  a fifth sub-tab rather than a status — it shows `#intakeQuestionsView`
  and hides the search box/help text/list. Everywhere below that says
  "Edit Intake Questions tab" now means that sub-tab.
- **"Edit Intake Questions" tab** (`preview/index.html`, staff-facing,
  not yet promoted to production `index.html`) — add/remove/reorder
  sections and questions, edit labels/type/required/options/min-max, and a
  guided (not raw-JSON) picker for `visibleIf` branching: pick a target
  question (only ones earlier in the form — a forward reference to an
  unanswered question can't drive visibility), a comparison
  (equals/notEquals/in/includes), and a value (a dropdown of the target's
  own options where it has fixed choices, free text otherwise). Edits a
  working copy (`schemaDraft`, deep-cloned on load) — nothing touches the
  live schema until "Save changes", which validates first (no duplicate
  question ids; every `visibleIf.id` must reference a question that still
  exists) and refuses to save with a specific error message if either
  check fails, PATCHes `IntakeFormSchema`, then calls
  `FPHM.applyLiveSchema()` locally so this app's own Intake Forms tab
  reflects the change immediately too, not just the public form on its
  next fetch. Text-field edits (label wording, option lists, intro/
  liability text) update `schemaDraft` in place WITHOUT a full re-render —
  same lesson as the public form's own answer inputs (see git history,
  index.html was originally re-rendering on every keystroke and losing
  focus/cursor position); only structural changes (add/remove/reorder/type
  change/`visibleIf` target change) call `renderFormEditor()`.
- **`intake/index.html`** — the public form. No sign-in (recipients have no
  Microsoft 365 account); autosave + a "Save & continue later" link
  (`?token=<uuid>`) with graceful local-only fallback if the network drops;
  canvas signature pad (mouse + touch); print/PDF view of the final answers.
  Talks to a Cloudflare Worker (`cloudflare-worker/`: `wrangler.toml`,
  `src/index.js`, `DEPLOY.md` — not part of this GitHub Pages deployment,
  deployed separately via `wrangler deploy`, live and verified working at
  `https://fphm-intake-func.ajjamoore.workers.dev`), which holds its own
  tightly-scoped app-only Graph credential (`Sites.Selected`, granted to
  just this one SharePoint site) so it can create/update/submit the
  recipient's session without any staff/minister credential ever touching
  a browser the public can reach. **Originally built as an Azure
  Function** (`azure-function/SETUP.md` in this repo still has that
  abandoned setup guide, preserved 2026-09-25 when the standalone `FPHM
  Intake Form` project's GitHub repo was deleted — see "Not yet done"
  below — kept only as historical reference, not the live path) —
  switched to Cloudflare Workers the same day after discovering the
  account with the right Entra/SharePoint roles had no Azure
  subscription, and the user didn't want to open one just for this;
  Cloudflare was already in use for the WhatsApp notification feature, so
  this reuses that same free-tier account rather than adding a new one.
  The `Sites.Selected` grant to the "FPHM Intake Form" Entra app
  registration (Client ID `5580dcc8-7837-48fe-a0cf-92eda3959cb0`) carried
  over unchanged — only where the credential runs changed, not the
  credential itself or the SharePoint-side permission model.
- **Staff view** — a new "Intake Forms" tab, currently in
  `preview/index.html` only (not yet promoted to production `index.html` —
  see "Not yet done" below): Submitted/In-progress list, search, full
  detail view, print/PDF. Reads `IntakeResponses` directly via the same
  delegated Graph session as every other tab (`Sites.ReadWrite.All`,
  already consented) — no Worker involved for reads, staff already have
  real permissions.
  - **Archive REMOVED 2027-01-01.11** (Andrew: linking forms to people with completed sessions made it unnecessary). No Archive/Unarchive buttons, no Archived sub-tab; `archiveIntakeForm()`/`unarchiveIntakeForm()` are gone. Forms already "Archived" in SharePoint are mapped on load to Submitted (if `SubmittedAt`) else InProgress, so they show as if never archived; SharePoint isn't rewritten. Delete stays. The Worker and My FPHM still accept "Archived" harmlessly. The note below is history.
  - **Archive and permanently delete any intake form** (added 2026-09-28,
    at the user's request — "I want a way to archive and delete intake
    forms"): a third "Archived" sub-tab sits alongside Submitted/In
    progress. Every form card, in any of the three sub-tabs, gets an
    **Archive** button (`archiveIntakeForm()`, PATCHes `Status: 'Archived'`
    — reversible, confirmed but not styled as dangerous) that becomes an
    **Unarchive** button once archived (`unarchiveIntakeForm()`, no
    confirmation needed since nothing destructive happens — puts it back
    to `'Submitted'` if it was ever submitted, `'InProgress'` otherwise),
    and a **Delete** button (`deleteIntakeForm()`) that's now offered for
    every status, not just InProgress — see the note on that function
    above for why broadening it was reasonable once Archive existed as the
    softer path first. `renderIntake()`'s filter changed from a binary
    Submitted/not-Submitted split to matching `i.status` against the
    active sub-tab directly, now that there are three real states instead
    of two. Every new button here is a labeled text button (`.btn`
    variants) per the no-icon-only-controls standing rule in Style/tone
    notes — none of this needed an icon in the first place.
  - **"Submitted" split into "Unlinked"/"Linked"** (added 2026-09-29, at
    the user's request — "submitted would become unlinked and any intake
    that has been linked would be under the linked [tab]"): the sub-tabs
    are now Unlinked / Linked / In progress / Archived. Both Unlinked and
    Linked are `status==='Submitted'` forms — split by whether
    `linkedIntakeResponseIds()` (see "Intake form linking" below) contains
    that form's id. In-progress and Archived are unaffected; linking only
    ever applies to Submitted forms in practice. A Linked card's summary
    line names which recipient's session it's linked to
    (`sessions.find(s=>s.intakeResponseId===i.id)`) instead of the
    submitted date, so staff can see the connection without opening the
    form. Default landing sub-tab changed from `'Submitted'` to
    `'Unlinked'` — the new "needs attention" view.
- **Recipient matching** — same convention as the existing "recipient
  session history" panel in the session modal: matched by name only (no
  persistent recipient record to join on). `findIntakeForRecipient()` in
  `preview/index.html` powers a banner in the session modal
  (`renderIntakeMatchPanel()`, hooked into `renderRecipientHistory()`) that
  jumps straight to a matched intake form.
- **Intake form linking (added 2026-09-26)** — the plain name-match above
  is only ever a suggestion now, not the final word: a Booked slot's card
  and each Waiting/Unplaced Candidates entry in the Schedule & Planning
  tab show a persistent `renderIntakeLinkBlock()` panel that reads/writes
  that session's own `IntakeResponseId` column (see the PrayerSessions
  schema above). If unset, it shows the name-match suggestion with a
  one-click "Link this form"; either way, "Change"/"Choose a different
  form" opens a small search-by-name-or-email picker
  (`renderIntakeLinkPicker()`) for the misspelling/duplicate-name case,
  and "Unlink" clears it back to the plain suggestion. A linked form whose
  own name doesn't match the recipient's is still shown (staff explicitly
  chose it — an override, not a bug) but flagged with a visible mismatch
  warning. `portal/index.html`'s `findMyIntakeForRecipient()` prefers the
  same link when one of the minister's own sessions for that recipient has
  it set, falling back to its own name match otherwise. **Requires the
  IntakeResponseId column to actually exist in SharePoint** — added
  manually by the user (same as Priority/Contacted before it, see history
  above), not by this app; the mapping code reads it safely as null if the
  column isn't there yet, same convention as those two.
  **An intake form already linked to one session is excluded everywhere
  else a form gets suggested or picked** (`linkedIntakeResponseIds()`,
  added 2026-09-29, at the user's request — "any linked intake form should
  not be available in the list of forms to link for other people"):
  both `findIntakeForRecipient()` (the auto-suggested match banner) and
  `intakeLinkPickerResultsHtml()` (the manual search picker) now filter
  out any intake response id already present on some *other* session's
  `IntakeResponseId`, so the same recipient's answers can't end up linked
  to two sessions at once, whether by an accidental duplicate-name
  auto-match or a manual pick. Harmless for a session's own current
  link — reopening "Change" on a session that already has one just won't
  offer to re-link the same form to itself, which was never a meaningful
  action anyway.
- **Linking for people past the Waiting List** (2027-01-01.9, Andrew: 4 unlinked forms belonged to completed sessions): Completed Sessions By recipient (New look: Recipients > History) cards show `renderIntakeLinkBlock()` on `personAnchorSession(name)` (their Waiting entry if any, else Session #1), and Intake Forms > To link cards have "Link to a person" (`intakePersonPickerHtml()`, `intakePersonResultsHtml()`, `linkIntakeToPerson()`, confirms, warns when names differ). Both pickers put likely matches first via `nameMatchScore()` (same name, same last name, same first name, email in contact). `toggleIntakeLinkPicker()` now re-renders Completed too.
- **Preventing accidental duplicate in-progress forms (added
  2026-09-26)** — the two-device case (someone starts the form, doesn't
  save/use their resume link, then opens it fresh on another device) used
  to silently create two separate InProgress records for the same person.
  Once the Personal Information section (name, email, country of birth)
  is complete, the public form calls the Worker's new
  `/api/intake/find-duplicate` endpoint; if another InProgress record
  matches all three fields, it offers "Continue that one" (switches over
  via `resumeWithToken()`, the same load path a saved resume link uses)
  or "Keep this new one". Deliberately requires all three fields to
  match, not name alone — a name-only match would let anyone who knows or
  guesses a name pull up a stranger's in-progress form and its answers,
  which this data's sensitivity can't take on. Staff can clean up
  whatever's left from before this existed (or the rare case someone
  declines to resume) via the Delete action on the Intake Forms tab
  (`deleteIntakeForm()`) — **originally offered only for InProgress forms,
  broadened 2026-09-28 (see "Archive and permanently delete any intake
  form" below) to every status**, now that Archive exists as the safer,
  reversible action a form graduates through first. That delete action
  surfaced a real bug the same day: a visitor whose token got deleted
  this way came back to a 404 on load, which the code treated exactly
  like a network failure - it fell into "offline" mode and just stayed
  there forever, since the record it was waiting to sync to no longer
  existed. Fixed by having `apiClient.js`'s `post()` tag a failed
  request with its HTTP status, so `boot()`/`resumeWithToken()`/`doSave()`
  can tell "genuinely offline" apart from "that token doesn't exist any
  more" and call `recoverFromDeletedToken()` on the latter - gets a fresh
  token and re-adopts whatever's saved locally under the old one (or
  lands on a clean Intro screen if there's nothing local), instead of
  leaving the visitor stuck.
- **Visitor can reset their own in-progress form** (added 2026-09-26,
  relabeled "Reset Form" 2026-09-29 at the user's request — the button
  said "Delete my answers," describing the mechanism rather than what
  it's actually for) — a "Reset Form" link sits next to "Save & continue
  later" in the sticky top bar while filling the form out, calling
  `confirmAndDeleteForm()` (function name unchanged — still literally a
  delete under the hood, just relabeled/reworded at the UI level), with
  its `window.confirm()` prompt reworded to match ("Reset this form and
  start over? All your answers will be cleared. This can't be undone.").
  Hits the Worker's `POST /api/intake/delete { token }` (`handleDelete()`)
  and then resets to a clean Intro screen. Trust boundary is the same one
  load/save/submit already use: knowing the token (a random UUID) is
  proof enough, no separate check. **InProgress only, not Submitted** -
  originally also
  offered on the thank-you screen after submitting, removed the same day
  at the user's explicit request: once a form is Submitted, staff/
  ministers may already be relying on it for a scheduled session, so the
  recipient shouldn't be able to pull it out from under them. Enforced in
  both places, not just by hiding the button - `handleDelete()` itself
  returns 403 for a Submitted item, so it can't be bypassed by calling
  the endpoint directly.
- **Ministry name shown on every section, not just the intro screen**
  (`.intake-top-title`, added 2026-09-29, at the user's request):
  `renderTopBar()` now includes an `<h1>` reading "Freedom Prayer Healing
  Ministry Intake Form" above the Reset Form/Save & continue later
  buttons, on every section and the final step — previously the ministry
  name only appeared once, on the intro screen's own `<h1>` (sourced from
  the staff-editable `INTRO_TEXT.title` in `js/formConfig.js`, which
  currently reads "...Intake Questionnaire", a slightly different wording
  left as-is — this new heading is a separate, fixed string, not tied to
  that editable config). Started smaller than the intro's own h1 (1.05rem
  vs 1.6rem, since this one stays pinned on screen the whole time via
  `position:sticky`), then sized up to 1.35rem the same day after the
  user saw it live and asked for it larger.
- **Branded to match the main app** (`intake/css/styles.css`, added
  2026-09-29, at the user's request): the public form used to run its own
  unrelated teal palette (`--accent:#3b5f5a`) and system-font stack,
  disconnected from the rest of the app. Its `:root` variables now carry
  the exact same values as the Scheduler's own palette (`--bg`, `--card`,
  `--ink`→`--text`, `--ink-soft`→`--muted`, `--border` all identical),
  with `--accent`/`--accent-dark` set to the ministry's gold/terracotta
  (`#aa5a3c`/`#8a4a30`) rather than the Scheduler's brighter
  `--primary` orange — that orange needs dark text for contrast (see the
  Scheduler's `--on-primary`), while gold reads fine with the white button
  text this form already used, so gold was the better single-accent
  choice here. Fonts switched to the same Google Fonts pair as the main
  app (Jost for body text, Playfair Display for headings), loaded from
  the same `<link>` this page already had for Dancing Script (the
  signature font) — one combined font request, not a second `<link>` tag.
  A couple of leftover hardcoded teal tints (`#eef3f1` on the resume
  banner and a selected choice option) were swapped for a matching light
  terracotta tint (`#f3e7e0`); everything else already used the CSS
  variables and updated automatically.
  - **Progress bar looked pre-filled** (fixed 2026-09-29, same
    request — "it looks like it's full... could be that the incomplete
    color needs to change"): `.progress-outer`'s track color used to be
    `var(--border)` (`#9d8b67`), close enough in tone to `--accent`
    (`#aa5a3c`, both warm mid-browns) that an empty or barely-started bar
    read as already complete. Lightened the track to a clearly-neutral
    `#e8e0d3`, and gave `.progress-inner` a `min-width:8px` so even the
    very first section shows a visible sliver of fill rather than nothing
    at 0% — both the user's own suggested fixes.
  - **Title scrolls away; only the controls stay pinned** (2026-09-29, at
    the user's request): the ministry-name `<h1>` now sits *outside*
    `.top-bar-sticky`, in normal flow, so it scrolls off with the content.
    Only Reset Form / Save & continue later, the progress bar and the
    section indicator stay sticky. This replaced a same-day attempt that
    collapsed the title to "FPHM Intake Form" beside the buttons via a
    scroll listener (`.collapsed`, `syncTopBarCollapse()`) — the user
    rejected that wording and asked for it undone; all of that JS/CSS was
    removed, not left dormant. Because the title now precedes the bar, the
    bar's old `margin-top:-12px` was dropped.
  - **Sticky top bar's section-indicator spacing** (added 2026-09-29,
    same request; reworked the same day after a screenshot): first
    attempt bumped `.progress-label`'s `margin-bottom` 10px→14px, but a
    margin on the sticky bar's last child collapses out through the
    parent, so the bar's painted background still ended right at the
    label text and form cards scrolling underneath looked joined to it.
    Real fix: `padding-bottom:16px` on `.top-bar-sticky` itself (painted by
    its own background), label margin set to 0, plus a soft bottom
    `box-shadow` so the bar reads as a separate floating layer. Title
    (`.intake-top-title`) also sized up again, 1.35rem→1.75rem.
  - **No trailing gap under the sticky bottom nav buttons** (added
    2026-09-29, same request — "when I scroll all the way down... there
    is space underneath the navigation buttons... There should be no
    extra space"): `.nav-row-sticky` (Back/Next, Save/Submit) is always
    the last element rendered inside `.wrap`, and `.wrap` had `padding:
    24px 18px 80px` — that trailing 80px sat *after* the sticky nav in
    document flow, so once a visitor scrolled to the true end of the
    page, the nav (which can only stay pinned to the viewport bottom
    while there's more content below to scroll past) settled at its
    natural in-flow position above that 80px gap, visibly detaching from
    the bottom edge. Fixed by dropping `.wrap`'s bottom padding to `0` —
    `.nav-row-sticky` already has its own `16px` bottom padding, which is
    what now provides the only breathing room below the buttons.
- **Long free-text answers auto-grow instead of clipping/scrolling**
  (added 2026-09-26) — every `<textarea>` (the "please explain"
  questions, and the checkboxes "Other, please specify" box) grows to
  fit what's typed via `autoGrowTextarea()`, called on every keystroke
  and once per question on render (so a prefilled multi-line answer
  starts at the right height too). This also fixed a real layout bug:
  the "Other" box used to be a plain `<input>` sized by CSS `width:100%`
  inside a `display:flex` (row) `.choice-option` with no `flex-wrap` -
  without a line break, that width was computed against the whole row's
  space *in addition to* the checkbox and label already sitting there,
  so it visibly overflowed past the card's right edge instead of
  wrapping onto its own line. Fixed by adding `flex-wrap:wrap` to
  `.choice-option` and `flex:1 1 100%` to `.other-text`, which now forces
  it onto its own full-width line the way `margin-top:6px` alone never
  actually did.
- **Minister portal** — `portal/index.html` adds a "View intake form" link
  on a recipient's Schedule/Completed Sessions group, but **only once
  staff has explicitly linked that session to a specific intake form**
  (tightened 2026-09-26, at the user's explicit request — an earlier
  version also fell back to a plain name match when nothing was
  explicitly linked, which meant a minister could see a matching form
  before any admin had approved it; there is deliberately no such
  fallback any more, `findMyIntakeForRecipient()` returns null unless
  `intakeResponseId` is set on one of that recipient's sessions).
  **2026-12-22.1**: the link may be on ANY of the recipient's sessions (any
  team), as in the admin app, as long as the minister has a session with
  them; follow-up sessions are new records without the link, so Session #2+
  teams saw nothing before. Archived forms with `submittedAt` also count. `findMyIntakeForRecipient()` also still requires the
  recipient to actually appear in `mySessions()` before it'll match
  anything — **this is a client-side filter only, not a SharePoint-
  enforced boundary**: the Ministers group has Read on the whole
  IntakeResponses list (Graph doesn't reliably enforce per-item permissions
  even for privileged users — see gotcha #11), so a minister with the portal
  open could technically fetch any recipient's answers directly via Graph.
  Explicitly accepted for this data despite its sensitivity (health, abuse,
  addiction, spiritual/occult disclosures) — decided 2026-09-24 rather than
  silently inherited from the BlackoutDates precedent. Revisit if a stronger
  boundary is ever wanted (would mean routing minister reads through a
  server-side check instead of direct Graph access).
  **Submitted forms only** (also tightened 2026-09-26) — an in-progress
  form isn't a finished record yet, and a minister has no business seeing
  a recipient's answers before they've actually finished and signed. The
  view modal is otherwise unchanged read-only (no edit/link/unlink here,
  ever - that stays admin-only in `preview/index.html`) except for a new
  **"Print / Save as PDF"** button
  (`printIntakeView()`) — the modal itself can't reliably print in place
  (a `position:fixed` overlay behaves inconsistently across browsers'
  print engines), so this builds the same document shape as the
  recipient's own printout (answers, then the Liability Release wording
  and signature together at the bottom) into a separate, normally-hidden
  `#intakePrintArea`, isolated for print via a `.printing-intake` body
  class (`visibility:hidden` on everything else, that one area repositioned
  to the page origin) rather than the modal itself.
- **Not yet done**: **not promoted to production** — the merge commit was
  explicitly a preview build; `index.html` has no Intake Forms tab and
  doesn't load `js/formConfig.js`/`js/formEngine.js` yet (see "Architecture"
  above). Follow the normal "Deployment workflow" above to promote once
  it's been tested at the live preview URL. **The standalone `FPHM Intake
  Form` project's GitHub repo (`FPHM2026/prayer-intake`) was deleted
  2026-09-25** (at the user's request, this merge already confirmed
  complete) — its Azure deploy guide was copied into this repo first as
  `azure-function/SETUP.md` before deletion, so nothing was lost, even
  though that path was abandoned for Cloudflare the same day; the local
  folder (`H:\My Drive\Claude\FPHM Intake Form`) still exists on disk as
  an unlinked historical reference if ever needed, just not on GitHub
  anymore. Unlike that abandoned path, **the Cloudflare Worker actually
  is deployed and live-verified** — `intake/js/apiClient.js`'s
  `FUNCTION_BASE_URL` points at it for real, so the public form is no
  longer running in its offline fallback mode for real users. The **"Edit
  Intake Questions" tab is also preview-only so far** — same promotion
  step needed. It can edit `INTRO_TEXT` (the framework-explanation intro
  screen, added 2026-09-25 - `renderFormEditorIntro()`, its own small
  editor above the sections list since it isn't a question and doesn't
  live in `SECTIONS`) and, as of 2026-09-26, `LIABILITY_TEXT` too (the
  liability release wording on the final signature screen -
  `renderFormEditorLiability()`, same pattern as the intro editor). Both
  became rich text later the same day - a `contenteditable` box
  (`.rte-editable`) with a `document.execCommand()`-based toolbar
  (`richTextToolbarHtml()`: bold/italic/underline/lists/clear formatting,
  no external library) instead of a plain textarea, storing real HTML in
  `INTRO_TEXT.body`/`LIABILITY_TEXT.body` rather than an array of
  paragraphs or a plain pre-wrapped string. `FPHM.introBodyHtml()` /
  `FPHM.liabilityBodyHtml()` (`js/formEngine.js`) render that HTML and
  transparently upgrade either legacy shape the first time it's loaded
  into the editor or shown on the public form, via an `isHtmlBody()`
  heuristic (a real tag present means "already migrated"). Rendered
  trusted/unescaped everywhere - safe, since it's staff-authored through
  this same editor, the same trust level as every other part of the
  schema staff already fully control. The public form's own print/PDF
  view (`#printArea` on the thank-you screen) now also shows the
  Liability Release title, wording, and the recipient's own signature
  image - added 2026-09-26 alongside the rich-text change (initially
  placed above the answers, moved to the bottom next to the signature
  the same day per explicit request, so the printout reads answers
  first then what was agreed to and signed, together, at the end).
  Needed two follow-on changes to actually have a signature available to
  show: the Worker's `handleLoad()` now returns `signatureDataUrl` too
  (previously only `handleSubmit()`'s request body ever saw it - a
  revisit via a resume link had no way to get it back), and
  `state.signatureDataUrl` is now populated on a successful submit, not
  just the offline-fallback path that already saved it to
  `localStorage`. The same 2026-09-26 change also added a "type your name instead" mode to
  the public form's signature step (`js/formEngine.js`'s
  `attachSignaturePad` gained `setMode()`/`setTypedText()`): a visitor can
  toggle between drawing with mouse/touch and typing their name, which
  gets rendered onto the same signature canvas in a cursive Google Font
  ("Dancing Script", loaded via `<link>` in `intake/index.html`) so the
  stored `SignatureDataUrl` stays a plain PNG data URL either way — every
  downstream consumer (staff Intake Forms tab, minister portal modal)
  needed zero changes. There's also no raw-JSON fallback for a
  `visibleIf` shape the guided picker can't express (per the explicit
  2026-09-25 decision to keep the picker guided-only rather than exposing
  the schema directly); either would mean hand-editing `js/formConfig.js`'s
  shape or extending
  the editor later if that's ever actually needed.

## Not yet built
- **Calendar (month grid) view** — was planned but never built in this HTML
  version. The agenda/Schedule view covers the "chronological list" requirement
  on its own; the calendar grid is a nice-to-have, not yet started.
- **Location as a report dimension** — Reports' Session/Training/Drop-in
  Statistics (built 2026-09-21, see "Features implemented") don't break
  down or filter by Location yet, even though it's now a clean,
  admin-managed list via Settings rather than free text. A reasonable
  optional addition, not started.

## Known gotchas (hard-won, don't reintroduce these bugs)
1. **Graph list item IDs are strings, not numbers.** Comma-separated ID fields
   (AssignedMinisterIDs etc.) get parsed with `parseInt`. If you load a list's
   raw `id` without also converting it to a number, you get silent `===`
   mismatches everywhere (checkboxes that never show as checked, blank IDs on
   save). Fix already applied: `listItems()` does
   `{ ...i.fields, id: parseInt(i.id, 10) }` — note `id` comes *after* the
   fields spread, because Graph's `fields` object sometimes has its own stray
   `id`-like key that would otherwise silently win.
2. **MSAL v3 requires `await msalInstance.initialize()`** before any other MSAL
   call, or you get `uninitialized_public_client_application`. Already handled
   via a cached `msalReady` promise awaited at the top of `init()` and the
   sign-in handler.
3. **`interaction_in_progress` errors** happen when a previous sign-in attempt
   didn't complete cleanly (closed popup, page reload mid-flow) and MSAL's
   internal flag gets stuck — worse with `localStorage` since it persists
   across sessions/users on a shared device. Fixed by using `sessionStorage`
   instead, plus auto-clearing the stuck flag and prompting a retry if it
   happens again.
4. **`wireApp()` must only run once.** It attaches all click handlers; if
   called twice (e.g. after a sign-out/sign-in cycle) every handler fires
   twice. Guarded with an `appWired` flag.
5. **SharePoint "Multiple lines of text" columns default to Rich Text**, which
   stores values as raw HTML — shows up as literal `<div class="ExternalClass...">`
   garbage in the app. Always set these to Plain Text in SharePoint's column
   settings (Notes fields on PrayerSessions, BlackoutDates, Prospects all hit
   this).
6. **SharePoint Online forces `.html` files in a document library to download
   instead of rendering**, and blocks custom script on modern sites by default.
   This is why the app is hosted on GitHub Pages, not inside SharePoint itself.
   Don't try to move it back into a SharePoint doc library — it doesn't work,
   full stop, regardless of what's inside the file.
7. **Azure AD admin consent** for `Sites.ReadWrite.All` needs a Global
   Administrator or similarly privileged role — a regular user can register the
   app itself but can't grant tenant-wide consent. Already granted; if you ever
   re-register the app or change scopes, you'll need that consent step redone.
8. **AADSTS9002326 "Cross-origin token redemption" error** happens when a
   redirect URI is registered under the **Web** platform in Entra instead of
   **Single-page application** — Web assumes a confidential server-side
   client and blocks the cross-origin token exchange MSAL's popup/silent
   flows need. Every redirect URI this app uses (root, `/preview/`,
   `/portal/`) must live under the Single-page application platform
   section, never Web — this has regressed more than once (a URI ending up
   duplicated under both platforms, or added under the wrong one by habit).
   If it happens again: Entra admin center → App registrations → this app →
   Authentication → check both the Web and Single-page application sections
   for the exact URI that's failing.
9. **Two `position:sticky;top:0` elements don't stack, they overlap.** If a
   banner sits above the main sticky nav in DOM order, giving both the same
   `top:0` makes whichever has the higher z-index render on top of the
   other once scrolled, rather than the nav pushing below the banner — fix
   is to only make ONE of them sticky (the preview banner deliberately
   isn't), not to keep raising z-index.
10. **Native `<input type="time">` renders 24-hour or 12-hour AM/PM
    depending on the page's locale, not anything CSS can control.** A bare
    `lang="en"` is ambiguous; `lang="en-US"` on `<html>` gets Chromium
    browsers (Chrome/Edge) to render 12-hour AM/PM. Firefox/Safari mostly
    follow the OS locale instead and may not be affected either way.
11. **SharePoint item-level "Read/Create/Edit items created by the user"
    restrictions are NOT reliably honored for Full Control users when
    accessed via Microsoft Graph**, even though the classic SharePoint web
    UI does honor that exemption for them. Confirmed empirically on
    BlackoutDates: an admin with Full Control (via group membership AND a
    direct grant) saw zero items until "Read access" was changed from "Read
    items created by the user" to "Read all items." Pragmatic fix used
    here: relax item-level restrictions to "all items" wherever they're
    set, and rely entirely on each app's own client-side filtering for the
    "you only see your own X" UX — an accepted tradeoff, not a SharePoint-
    enforced boundary.
12. **Filtering displayed items by a secondary control (date range) AFTER
    determining a search match can silently hide matches instead of
    showing them.** The Schedule tab's "search by minister or recipient"
    matched correctly, but then filtered the matched recipient's session
    list down to whatever the Upcoming/Past range allowed — if a matched
    minister's sessions all fell outside that range, the whole group
    vanished with no indication a match had even occurred. Fixed by
    skipping the range filter entirely while a search query is active —
    search overrides browsing filters, not the other way around.
13. **A wholesale preview → production copy carries `preview/index.html`'s
    own relative-path assumptions with it.** `PORTAL_URL` is `"../portal/"`
    in preview (one folder deeper than the repo root) but must be
    `"portal/"` in production — copying the file verbatim silently points
    production's minister sign-in redirect one level too high. Also strip
    the `#previewModeBanner` CSS/markup block AND the comment that explains
    it (the comment sits just above the CSS rule it describes, easy to
    leave orphaned if only the rule itself gets removed) — production never
    had this one. Check it by hand after every promotion; nothing catches
    this automatically.
    **Historical note, no longer applicable as of 2026-09-27**: this gotcha
    used to also cover stripping the **Changes tab** (`panel-changes`
    section, its nav button, `CHANGE_LOG`/`renderChangeLog()`,
    `wireApp()`'s `$('#changesSubtabs')` binding) out of every promotion —
    missing any one piece of that surface threw `TypeError: Cannot read
    properties of null (reading 'querySelectorAll')`, caught by
    `afterSignIn()`'s try/catch and shown to every signed-in user as a
    misleading "Could not load data... Check the SharePoint site URL"
    error. That whole strip step is now **moot**: the Changes tab ships in
    both preview and production unconditionally as of the 2026-09-27
    promotion (see step 1 of the promotion process above) — there is
    nothing left to strip or grep for on this front.
    **Hit again on 2026-09-26/27, different bug, same root cause**:
    `preview/index.html` lives one folder deeper than the repo root, so
    every path it references to something also at the repo root has to
    start with `../` — `PORTAL_URL`, `INTAKE_URL`, the `<script
    src="../js/formConfig.js">`/`formEngine.js` tags, and the "Open
    Intake Form" link's `href="../intake/"` all correctly say `../` in
    preview. Every one of them is **wrong** once wholesale-copied into
    `index.html` at the actual repo root — `../js/formConfig.js` from
    there resolves one level *above* the repo, a silent 404 (the intake
    schema/engine just never loads, breaking the Intake Forms tab with no
    obvious error) rather than a crash. This will keep recurring on every
    future wholesale promotion for the same reason `PORTAL_URL` does —
    **after every promotion, grep production `index.html` for `\.\./`**
    (a literal `../`) and fix every hit *except* the one harmless comment
    at the top of the file that just mentions `(../js/)` descriptively.
14. **A literal `</script>` inside a JS string breaks the *enclosing*
    `<script>` tag, even though it's just string content to the JS parser.**
    The Reports feature builds a whole standalone HTML page (with its own
    `<script>...</script>` for `toggleRow`) inside a template literal in
    this app's own script. The **browser's HTML tokenizer** scans for the
    literal character sequence `</script` to end a script element — it has
    no concept of JS string/template-literal boundaries, so the first
    `</script>` anywhere in the raw file, even one meant as plain string
    content three template-literals deep, silently ends the outer
    `<script>` tag right there. Everything after it in the file stops being
    treated as script (functions defined below it just don't exist -
    `ReferenceError: X is not defined` on things that are clearly right
    there in the source), with no build step or linter to catch it, since
    the file is syntactically valid JS on its own and only breaks once
    embedded in HTML. Fix: write it as `<\/script>` (or any other escape
    that changes the source text without changing the resulting string)
    anywhere a literal `</script>` needs to appear inside a `<script>`
    block's own content. Applies symmetrically to nested `<style>` tags
    too, though this codebase hasn't hit that case yet.

## History (why it's built this way, not some other way)
1. Started as a plan to host raw HTML/JS directly in a SharePoint document
   library — blocked (see gotcha #6).
2. Pivoted to Power Apps canvas app + Power Automate — this was fully designed
   (see git history / prior conversation) and functional, but the user wanted
   production hosting without Power Apps.
3. Rebuilt as this GitHub Pages + Microsoft Graph app, which is the current,
   live version. The Power Apps build is now obsolete and can be abandoned.
4. Added the minister portal (unlicensed Entra accounts, see "Minister
   portal" above) once it became clear ministers needed real self-service
   access to their own schedule and time off, without per-seat licensing
   cost — this superseded an earlier "Microsoft Forms + Power Automate, no
   accounts needed" idea that was considered and dropped in favor of real
   accounts with real sign-in.

## Style/tone notes
**No icon-only controls, ever, on any viewport** (standing rule, stated
explicitly 2026-09-28): a title tooltip only works with a mouse hovering,
and touch has no hover state at all, so an icon alone leaves a phone user
guessing what it does — and desktop has the screen room for a label
anyway, so there's no viewport where omitting one is actually justified.
Every icon button needs a visible text label next to the icon, not just
an `aria-label`/`title`. `.toolbar .icon-btn .btn-label` used to be
hidden above 640px (label only on phones) — fixed 2026-09-28 to always
show. Any icon-only button found anywhere in this app is a bug to fix,
not an accepted style choice.

**8px spacing scale** (standing rule, stated explicitly 2026-09-29): new
spacing — margin, padding, gap — should be a multiple of 8px (8, 16, 24,
32…), with **4px as the one permitted half-step**, reserved for tight
inline pairings like the gap between an icon and its label. This was
prompted by a real bug: `button.icon-btn` had no `gap` at all, so once
the no-icon-only-controls fix above made every label visible, the icon
and its text sat flush against each other on desktop with zero space
between them (mobile had an inconsistent 8px via a `.toolbar .icon-btn`
media-query override). Fixed by adding `gap:4px` to the base `.icon-btn`
rule (both `preview/index.html` and `portal/index.html`) and normalizing
every other hand-picked icon-to-label gap found nearby (`.wa-note`,
`.trend-legend`, the Refresh/Next Appointment header buttons, the
Contact/Contacted buttons) from their previous 5–7px odd values down to
the same 4px. **This was a targeted fix for icon-to-label gaps
specifically, not a retroactive audit of every margin/padding/gap value
in this ~5,500-line file** — plenty of pre-existing spacing (10px,
12px, 14px…) is still off the 8px grid and hasn't been touched. Apply
the 8px scale (with the 4px icon-label exception) to any spacing you add
or touch going forward; a wholesale retrofit of existing values is a
separate, larger task, not implied by this rule.

Now being built via Claude Code, not just chat. The person building this
prefers granular step-by-step instructions and iterative debugging —
screenshot the exact error, fix one thing, retest — and for SharePoint/Entra
configuration steps specifically (outside this repo, outside Claude's own
access) wants clear numbered instructions. Small verified steps tend to work
better than large unverified changes for this project, given how much of the
gotchas list above was discovered through exactly that process.

Real end-to-end testing — signing in with a real test minister account
against live SharePoint/Entra — has repeatedly caught bugs that local
mock-data testing structurally cannot catch, since mocking bypasses the
real auth/permission layer entirely: the AADSTS9002326 redirect-URI-
platform gotcha (#8), the SharePoint item-level-permission/Graph
unreliability (#11), the sticky-banner overlap (#9). Treat mock-data
testing (injecting `account`/`ministers`/`sessions`/etc. via the browser
console) as validating the app's own logic; treat real-account testing as
the only way to validate the Entra/SharePoint configuration around it — the
two are not substitutes for each other.

Feature requests get tracked in a separate Claude-authored artifact ("FPHM
Scheduler — Punch List," a claude.ai artifact, not a file in this repo) that
the user shares a link to — often with real design detail (exact columns,
which UI pattern to reuse, what to explicitly exclude) well beyond what
gets repeated in the chat message asking for the work. The Reports tab was
first built from a reasonable-sounding but incomplete guess when that
spec wasn't checked first, and had to be substantially reworked once it
was (see gotcha-style lesson: when a request references "requirements,"
"the punch list," "what was requested," or similar and no link is in the
current conversation, ask for the artifact link before designing anything
non-trivial, rather than proposing options and building from whichever one
sounds closest).

## Working on this repo across multiple chat sessions
This repo now has several features developed in parallel across different
Claude Code chats at once (e.g. the Intake Forms merge and a WhatsApp
booking-notification feature landed around the same time, 2026-09-24/25).
Two sessions editing the same checked-out working directory at once step on
each other's uncommitted changes — this was discovered the hard way when one
session's readiness check turned up another session's in-progress,
uncommitted `preview/index.html` edits sitting in the shared directory.

**Standing policy: start a new feature in its own git worktree**, not the
main checkout. Use the `EnterWorktree` tool (name it after the feature,
e.g. `intake-forms`, `whatsapp-notify`) at the start of a session doing
non-trivial new work in this repo — this project's own CLAUDE.md content
counts as the "project instructions" that tool checks for, so a session
reading this file should treat starting a worktree as the default for new
feature work here, not something that needs to be asked for every time.
Small doc-only or single-line fixes to the main checkout are fine without
one. When a feature is done, merge its branch into `main` (or `preview`,
per the promotion workflow above) normally and clean up the worktree.

## Minister push notifications (added 2026-10-21, production 2026-10-21.9)
- Ministers turn on phone notifications once per device on the portal's **Settings** tab (`#navSettings`/`panel-settings`, one `.settings-section` per setting; "Phone notifications" section `#pushSection` with an On/Off switch in `#pushRow` and a "Send a test" button `testPush()` → Worker `/api/push/test` while on; `renderPushCard()`/`enablePush()`/`disablePush()` in `portal/index.html`). History, all 2026-10-21 at the user's request: card on Schedule → small switch on Messages → its own Settings tab. The Settings tab stays hidden until `/api/push/key` answers. The portal is now an installable app: `portal/manifest.webmanifest`, `portal/icons/`, and `portal/sw.js` (shows pushes, opens the portal on tap; no offline caching). iPhone only allows web push from the Home Screen app (iOS 16.4+), so in plain Safari the card explains how to install instead. In installed-app mode the portal signs in by **redirect** (`IS_STANDALONE`, `handleRedirectPromise()` in `init()`), since popups are unreliable there.
- Subscriptions and sending live in the **intake Worker** (`cloudflare-worker/src/index.js`, `/api/push/*`), which already had app-only access to the site. Subscriptions are stored in a new SharePoint list **PushSubscriptions** (Title, MinisterId Number, SubscriptionJSON plain-text multiline), created by hand. Web Push encryption + VAPID are hand-written with WebCrypto (no npm deps); keys are Worker secrets `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` (setup in `cloudflare-worker/DEPLOY.md`). Every route but `/api/push/key` requires the caller's own Graph token (checked via Graph `/me` + tenant id); subscribe/unsubscribe/test map it to a minister by SignInEmail.
- **Messages tab** (portal, added 2026-10-21 at the user's request so a missed phone alert is still visible in the app): the Worker's `/api/push/session` also saves one item per targeted minister (pushed or not) to a hand-made **MinisterMessages** list (Title, MinisterId Number, Body plain-text multiline, SessionId Number, IsRead Yes/No); `/api/messages/list` and `/api/messages/read` serve only the caller's own. Portal: `#navMessages` with an unread `#msgBadge` (plus the app-icon badge via `setAppBadge`), `loadMessages()` on sign-in, on returning to the foreground and on a push; opening the tab marks all read. Unread/Read sub-tabs (`messageTab`, always opens on Unread, no help text under them); opening the tab no longer marks anything read, a minister does it with Mark as read / Mark all as read. Cards are one accordion per recipient (newest message in the summary with its coloured status chip beside the name, older below): green Booked, amber Time changed, red Canceled/Taken off. Top row: name, status chip, "N messages" count chip; a "Show/Hide N earlier messages" link under the summary makes the accordion obvious. No tap/hover colour. An × dismiss icon (`dismissMessages()` → Worker `/api/messages/delete`, caller's own items only) on each card (all its messages in that tab) and on each older message, plus a "Delete all" button on the Read tab (`deleteAllReadMessages()`). Read-tab cards have "Mark as unread" (`markMessagesUnread()` → `/api/messages/read` with `unread: true`) — an icon-only exception to the no-icon-only rule, at the user's explicit request (2026-10-21). Dismiss **permanently deletes** the SharePoint item; the user chose that over keeping a hidden record. Tapping a notification opens `?tab=messages`. **View session** (2026-10-26, at the user's request): a message whose `sessionId` is still one of the minister's own sessions gets a "View session" link (`viewMessageSession()`), which switches to Schedule (or Completed Sessions once done), clears search, widens the range filter if needed, opens that recipient's card and briefly highlights the row (`.sess-row[data-sid]`, `.flash`). Canceled/taken-off messages get no link, since the session is no longer theirs. Older messages in a card get their own link only when they're about a different session than the newest. Card footer (2026-10-26, at the user's request): full-width stacked buttons, View session (primary `.btn`) then Mark as read/unread (`.btn.secondary`), with the "Sent …" time under them. The tab stays hidden until the list route answers.
- The admin Scheduler pushes automatically on save (`pushNotifyMinisters()` in `onSaveSession()`): whole team on a new booking or a date/time change, only newly added ministers on other edits; never for past dates (Drop-in/Training included since 2026-10-22.1). Fails silently, so it's harmless before the Worker is set up. The portal card stays hidden until `/api/push/key` answers. WhatsApp notify (paid Meta/Twilio messages) was removed in 2026-11-13.3 when Andrew shut the number down; only the free "WhatsApp group created" toggle + chat link remain. The fphm-whatsapp-notify Worker is no longer called.

- **Notifications turned off by an update** (2026-11-21, at Andrew's request: on iPhone, alerts stop after an app/iOS update while Android is fine): `ensurePushStillOn()` runs from `pushCheckin()` on every open/foreground (not throttled). If this device had notifications on (`fphm_push_endpoint` in localStorage) but has no subscription now: permission still granted → re-subscribes quietly and registers with `replaces`; permission back to "ask" (or a silent subscribe refused) → shows `#pushLostBanner` with "Turn notifications back on" (`restorePush()` → `enablePush()`), since iOS only asks from a tap. The checkin no longer forgets the stored endpoint unless permission is denied. Can't help if iOS wiped the app's storage too, or if the minister denied permission.

## Installable admin Scheduler + test push button (2026-10-21.11, production 2026-10-21)
- `preview/index.html` links `manifest.webmanifest` + `icons/` (dark #474747 "FPHM / ADMIN" icons, distinct from the portal's terracotta ones) — both live next to the page, so the HTML lines are identical in preview and production. **At promotion also copy `preview/manifest.webmanifest` and `preview/icons/` to the repo root**, or production's links 404. Like the portal, `IS_STANDALONE` switches sign-in/token to `loginRedirect`/`acquireTokenRedirect` and `init()` calls `handleRedirectPromise()` (skipped when `window.opener`). `sw.js` (copied to root at promotion, like the manifest) is registered only so Chrome on Android offers "Install app"; it has no fetch or push handling. Root `sw.js` scope also covers /intake/ and /demo/, harmlessly since it does nothing.
- `waSectionHtml()` adds a "Send app notification" button (bell icon): `sendAppNotification(id)` (any Scheduled session with a team, Drop-in/Training included) confirms, then sends a `booked` notice via `pushNotifyMinisters()` (which now returns the Worker's JSON or `{error}`) and alerts how many devices it reached. It also writes a portal message per minister, same as a real booking.

## Admin notifications for new intake forms (2026-10-22.2, production 2026-10-22)
- Admin Scheduler Settings > **Notifications** sub-tab (`#settingsNotificationsTab`, hidden until the Worker answers `/api/push/key`): On/Off switch + "Send a test" (`renderAdminPush()`/`enableAdminPush()`/`disableAdminPush()`/`testAdminPush()` in `preview/index.html`).
- Worker routes `/api/push/admin/subscribe|unsubscribe|test`. Admin devices live in the existing **PushSubscriptions** list with `MinisterId` 0 and Title "Admin: <sign-in>" (no new list). An admin = tenant sign-in NOT on the minister roster whose own Graph token can open IntakeResponses (`adminForCaller()`). `handleSubmit()` pushes "New intake form received" to every admin device via `ctx.waitUntil` on the first submit only (not a re-submit or an Archived form).
- `preview/sw.js` now shows pushes; tapping opens `?intake=<id>` (`openIntakeFromLink()`), or posts `open-intake` to an already-open Scheduler, which reloads data and opens the form (`showIntakeForm()`; if a modal is open it only shows a toast). **At promotion copy `preview/sw.js` over root `sw.js`** (already part of the manifest/icons step) or production can't show the alerts.
- Worker deployed 2026-10-22 (version 8823e288).

## Admin Messages tab (2026-10-22.3, production 2026-10-22)
- Scheduler **Messages** tab (before Settings; hidden until the Worker answers): Unread/Read, Open form, Mark as read/unread, Delete, Mark all as read, Delete all on Read, unread badge (+ app icon badge). `loadAdminMessages()` etc. in `preview/index.html`. One shared inbox for all admins: Worker `/api/messages/admin/list|read|delete` use the same **MinisterMessages** list with `MinisterId` 0, Body = recipient name, SessionId = the IntakeResponses item id. `notifyAdminsOfIntake()` saves the message on every first submit, even with no admin push devices. Only forms submitted after the Worker deploy appear. Deleting a message never touches the intake form. `preview/sw.js` also posts `{type:'push'}` to open windows to refresh the tab. Worker deployed 2026-10-22 (version b4892e58).

## Session Notes (added 2026-10-03, Test only)
- Settings > **Session Notes** sub-tab edits a second form schema using the *same* editor as Intake Forms > Edit Questions: one DOM block (#intakeQuestionsView) is moved between the two hosts by showEditor('intake'|'notes'); ctiveEditor + D() (current draft) / dDirty() / dSetDirty() make every editor handler work for both. Intro/Liability boxes are hidden in notes mode.
- Storage: two **optional** SharePoint lists (the app works without them; the button is hidden and Settings shows setup steps): SessionNotesSchema (SchemaJSON plain-text multiline, SchemaVersion number; single item, created on first Save) and SessionNotes (SessionId number, NotesJSON plain-text multiline, Title). Both multiline columns must be **Plain text** (gotcha #5).
- Each note is one self-contained JSON document (	ype:'FPHMSessionNotes', formVersion, savedAt, session snapshot incl. lead + team, the full schema it was filled in with, and nswers for visible questions only), so notes never depend on the current form. Reopening a note uses its own embedded schema.
- Session Notes button (
otesButtonHtml) appears on booked/unlinked session cards and Completed rows (both views), not on Drop-in/Training. Admin app only; restricting to the session's lead belongs to the future portal version.
- Demo mock has empty SessionNotesSchema/SessionNotes lists so the feature works there.
- **Notes box under each row** (2026-10-30, at the user's request, Test): a grid question's editor option "Add a notes box under each row" (`q.rowNotes`) puts a textarea under every row of the notes form (on by default for a grid with `rowsFrom` since 2026-10-30.2, via `gridRowNotesOn(q)`; `rowNotes:false` turns it off), saved as `answers[id+'__rownotes'] = { row: text }` (`notesSetRowNote()`; only rows still shown are kept). Meant for "Was there an effect?", whose rows come from the sequences marked Yes, so each sequence used gets its own notes. The single box below the grid (`withNotes`) stays a separate option (General notes). `renderNotesHtml()` shows each row's note under it. Old notes are unchanged (they carry their own schema).
- **Lead writes notes in My FPHM** (2026-11-10, at the user's request: a follow-up session had no way to get its own notes from the portal): each Schedule/Completed session row in `portal/index.html` where the signed-in minister is **Lead** (user's choice; Support stays read-only) gets "Write session notes" / "Edit session notes ✓" (`writeNotesButtonHtml()`, `openSessionNotes()`, `#notesModal`), one note per session, same SessionNotes record as the admin app. The form-filling code (`notesQuestionHtml()` … `notesVisibleAnswers()`, `notesRecord()`) is a **copy** of the admin app's; change both together. Portal reads `SessionNotesSchema` (optional list) for new notes; button hidden if it can't. **Needs SharePoint: Prayer Ministers group Read on SessionNotesSchema and Contribute on SessionNotes.** Backdrop/Escape don't close the notes sheet (typed notes would be lost). Lead-only is a client-side check (gotcha #11).
- **First-session-only questions + Yes-only grids** (2026-11-23, production 2026-11-23.1, at Peter Ball's request via Andrew): a notes question or section can carry `firstSessionOnly: true` (editor checkbox "Only on the recipient's first session", notes editor only, `firstSessionToggleHtml()`/`setFirstSessionOnly()`). `notesFirstOk()` hides it and drops its answer unless `notesCtx.firstSession` (= `sessionNumberOf(s)===1`, set in `openSessionNotes()`); the editor preview shows it. A `choicegrid` with exactly one column (e.g. only "Yes") renders a checkbox per row: unticked = no entry (= No), required skips the every-row check; `rowsFrom` "Yes" still works. Both in the admin app and the portal copy. Intended use: prayer-need category checkboxes + "Yes: PR requested deliverance" under Chief prayer need, first session only, for later reports comparing first-session category/request with what happened across sessions. Old notes keep their own schema, so their explicit "No" answers still display.
- **Intake call notes** (2026-11-23.4, at Andrew's request): Settings > Session Notes has sub-tabs Session / Intake call (`#notesFormSubtabs`, `switchNotesSettingsForm()`); the editor's third mode `activeEditor==='call'` (`callDraft`/`callDirty`) adds a per-question "Visible to prayer ministers" tick (`q.pmVisible`, `pmVisibleToggleHtml()`, "Visible to PMs"/"Admin only" tags). No new lists: the form is a second **SessionNotesSchema** item with Title `intakecall` (both apps pick the session form as the first item NOT titled that), each call is a **SessionNotes** item with NotesJSON `type:'FPHMIntakeCallNotes'`, SessionId = the Waiting/Pre-Intake record id (which becomes the booked session). Loaders split these into `callNotes`, never `sessionNotes`. Admin: "Intake call notes" button on Pre-Intake cards (and Waiting cards once written, `callNotesButtonHtml()`, `openCallNotes()`, reuses `#notesModal` with `notesCtx.kind='call'`), "Call notes saved" tag; shown in full in `openRecipientNotes()` and `renderEarlierNotes()`. Portal: `callNotesForRecipient()` + `pmVisibleRecord()` show only pmVisible answers as an "Intake call" card in View session notes. Hiding is client-side only (Andrew chose this over an admin-only list; gotcha #11).
- **Prayer-type reporting prep** (2026-12-08.2, Peter's spec "Prayer-type reporting: changes needed now", via Andrew; the report itself is NOT built yet, planned on the Statistics tab once there are a month or two of 2027 data, from 2027-01-01, no backfill):
  - **`received` summary on every session-notes save** (`notesReceived(steps)` + `notesRecord()`, identical copies in `index.html`, `preview/index.html`, `portal/index.html` and `prototypes/session-steps/index.html`; change together). Worked out from the step-by-step notes' `steps[]` (fixed `cat` ids `inner`/`physical`/`deliverance`/`other`, never rename): `received = { inner, physical, deliverance, other, innerWithinDeliverance, deliveranceOutcome }`. `innerWithinDeliverance` = any deliverance spirit with `ground==='Yes' && deal==='Yes' && ih.length>0` (also sets `inner`). `deliveranceOutcome` across the session's deliverance steps: `null` (none) / `noResponse` (no step had `respond==='Yes'`) / `allRemoved` (every spirit `removed==='Yes'`) / `someNotRemoved`. The live question form has no `steps`, so its notes save `received: null` until the step-by-step form replaces it; `notesRecord()` already passes `notesCtx.steps` through as `steps` when present. Report rules: count people, not sequences; "Other" saved but not reported.
  - **Locked questions** (`q.locked`, `q.reportKey`; `isLockedQ()`, `lockedAt()`, `lockedProblems()`, `renderFormEditorReports()`, `useForReports()`): in the editor a locked question can't be deleted (no bin; its section's bin is disabled), retyped, set optional, or have its choices / grid rows / columns changed (shown as a read-only list); wording and position can still change; summary row shows a "Used by reports" tag (`.tag.reports`). Save refuses if a locked question in the last saved copy was removed or changed. Admins still tick answers normally.
  - **Request question**: the intake call form's "what prayer was asked for" tick question gets `reportKey:'request'`. Its live id/type couldn't be read from the cloud session, so Settings > Session Notes > Intake call shows a "Reports: the prayer asked for" card (`#formEditorReports`) until one question has that key: pick a Checkboxes (or one-column grid) question, guessed by choices mentioning inner/physical/deliverance, and "Use for reports" adds an "Unsure / not discussed" choice (`UNSURE_OPTION`), sets `required`, `locked`, `reportKey` (drops `limitPerColumn` on a grid). Required checkboxes already need at least one tick; a required locked one-column grid now also needs one (`notesVisibleAnswers()`, both apps). The later report finds the question by `reportKey==='request'`, links people by the Waiting record id (= call notes SessionId), not by name.
- **Prayer steps (step-by-step notes)** (2026-12-09.2, Andrew; prototype at `prototypes/session-steps/`): notes question type `steps` (Session form only, `questionTypesForEditor()`), answer = the `steps[]` array, rendered by the shared **`js/prayerSteps.js`** (`window.FPHMSteps`: `mount()`, `readOnlyHtml()`, `typesOf()`, `DEFAULT_TYPES`, `LOCKED_IDS`). Loaded by index.html, preview, portal (formEngine's `renderNotesHtml` calls `FPHMSteps.readOnlyHtml` for a steps answer). Admin + portal: `mountNotesSteps()`, steps branches in `notesQuestionHtml`/`notesVisibleAnswers` (sets `notesCtx.steps`, so `received` fills in), save refuses while a step is open; `notesRecord()` embeds `PRAYER_TYPES` into the saved schema. Prayer types live in the Session schema as `PRAYER_TYPES` (four fixed ids inner/physical/deliverance/other; sequence types: `sequences[{name,questions}]` + `common` questions; deliverance: `testQuestions` + `spiritQuestions`, inner healing for the ground uses `groundType`). Edited in Settings > Session Notes > **Prayer types** (`prayerTypesMode`, `renderPrayerTypesEditor()`, `pt*` functions, `prayerTypesProblems()` checked on save). Locked ids (reports): test `respond`; spirit `name`, `ground`, `deal`, `removed`; reserved ids `spirits, ih, ihDone, seq, a, cat, notes`. Nothing changes live until Andrew adds a Prayer steps question to the Session form. **2026-12-09.3 (Andrew: "not implemented as expected"), now matches the prototype:** Add/Edit step opens its own bottom sheet (`.ps-sheet-bg`, appended to body, z-index 60; the app's confirm box is raised to 70 while asking) instead of editing inline; types with `oneSequence` (default for physical/other) pick one sequence from a big-button list, then its questions (default only "Was there an effect?"), saved as one entry; `testVisible()` hides `respond` until `test` is answered; summaries use the prototype wording (effect tags, "Tested for spirits: …", spirit bits in `SPIRIT_ORDER`, "Ground not dealt with"), list shows "N steps", read-only view has per-type totals. Settings > Session Notes > Session shows `#formEditorSteps` (`renderFormEditorSteps()`, `stepsTurnOn()`, `stepsRemoveOld()` by label regex sequence/effect/deliver/spirit/manifest/underling, never locked questions); Prayer types has a "One sequence per step" tick. Demo rebuilt with a python port of build-demo.ps1 (same four edits). **2026-12-09.4 (Andrew: "exact same as the prototype"): the notes screen IS the prototype now.** `FPHMSteps.openPage()` (second IIFE at the bottom of `js/prayerSteps.js`) runs the prototype's own markup/CSS/code inside a shadow root on a full-screen host (`#psPageHost`, z-index 1000), so app CSS can't touch it; its CSS is copied from `prototypes/session-steps/index.html` (`:root`/`body` → `.pg`). Inline handlers call `window.PSP.*`. Both apps' `openSessionNotes()` call `openStepsNotesPage()` for every NEW note and for any saved note with steps (`FPHMSteps.isStepsRecord`); older question-form notes keep the old modal. No turn-on step any more (the Settings card just explains this). Saved shape = the prototype's: inner `{cat, ih:[{seq, blessing, hmPJ, hmLP, pjSaw, pjHeard, lpHeard, lpDetails, details, effect}], notes}`, physical/other `{cat, seq, effect, notes}`, deliverance `{cat, deliv:{test, testChecks, testName, respond, spirits:[...prototype spirit fields, ih, ihDone]}, notes}`; record answers `{need, steps}` with schema `{SECTIONS:[need textarea, steps], PRAYER_TYPES}`. `normalize()` converts the .2/.3 `entries` shape. Prayer types supply names/hints, sequence lists, option lists, changed labels, and any added questions (rendered generically, stored flat on the entry/spirit); prototype wording is used while a label is unchanged. Read-only view (`readOnlyHtml`) = prototype "Ministry used" card + step cards, CSS injected as `#psro-css` scoped to `.psro`. To check a change, run the same clicks on the prototype and the demo and compare screenshots (/tmp/pw/cmp.js pattern). **2026-12-09.5 (Andrew: "I don't want it to open the prototype link. I want the session notes form replaced with the same structure and logic"):** no full-screen page any more. `FPHMSteps.mountForm(#notesBody, {types, record})` puts the prototype's Chief prayer need card + Steps list (shadow root, no sess-head/bottom bar) inside the normal `#notesModal` (title, sub line, earlier notes, Cancel / Save Notes); the Add/Edit step sheet is a second shadow host on `<body>` (`#psSheetHost`, z-index 1000). `openStepsNotesForm()` / `saveStepsNotesForm()` in both apps (`notesCtx.stepsForm`), `FPHMSteps.formValue()` returns `{need, steps, schema}` or `{error}` while a step is open; `closeSessionNotes()` and `renderNotesForm()` call `FPHMSteps.unmountForm()`. `openPage()` is kept but unused. **2026-12-09.6 (Andrew's screenshot: Settings > Session Notes > Session still listed the old sections):** `#formEditorSteps` now shows a "Replace with the step-by-step form" button (`stepsReplaceForm()`) until `stepsFormCurrent()` is true (only a steps question plus Chief prayer need). It rewrites SECTIONS to one "Session notes" section = the existing Chief prayer need question (id kept, forced textarea) + `{id:'steps',type:'steps'}`, fills PRAYER_TYPES if missing, then Andrew presses Save changes. `lockedProblems()` skips its removed-locked check when the notes draft has a steps question. Old `stepsTurnOn`/`stepsRemoveOld` are unused. **2027-01-01.5 (Andrew: step-by-step must be the only option):** the Session form is ALWAYS Chief prayer need + steps. `stepsSessionSchema(sc)` rebuilds `notesSchema`/default on load (only PRAYER_TYPES kept from the saved item); Settings > Session Notes > Session shows just an info card (`renderFormEditorSteps()`) + the Prayer types editor, no sections/Add section; Preview form opens the steps form; every new note (Scheduler + My FPHM) uses the steps form; only saved old-style notes still open the old question form. `stepsReplaceForm`/`stepsTurnOn`/`stepsRemoveOld`/`stepsFormCurrent` and the Statistics "not step-by-step"/leftover warnings are gone. Earlier: **2026-12-09.7 (Andrew):** no separate Prayer types sub-tab; `renderFormEditor()` appends the Prayer types editor (`.pt-under-session`, `renderPrayerTypesEditor()` into it) below the Session form's sections whenever the notes draft has a steps question. `prayerTypesMode` stays false.
- **Yes/No toggle question** (2026-11-23.5, at Andrew's request): notes forms only (Session + Intake call), type `toggle` (`GRID_LABELS.toggle` = "Yes/No toggle"); filled as a `.push-toggle` switch in `notesQuestionHtml()` (admin and the portal copy), starts off and saves "No", on saves "Yes"; the `visibleIf` picker offers Yes/No for it.
- **Earlier notes for follow-ups** (2026-10-28, at the user's request): `FPHM.renderNotesHtml(record)` in `js/formEngine.js` renders a saved note read-only from its own embedded schema. Portal (`portal/index.html`): SessionNotes is an optional list (`OPTIONAL_LISTS`; missing/unreadable hides the feature); a recipient's Schedule/Completed card gets "View session notes" (buttons full width and stacked under 640px, label width above) (`recipientLinksRowFor()`, `notesForRecipient()`, `#notesViewModal`) showing every note for that recipient by name match, any team, newest first, as one collapsible row per session with the newest open (`showNotesView()`) (per-session buttons on each row were tried 2026-10-29 and removed the same day at the user's request), shown only if the minister has a session with them (client-side filter only, gotcha #11). Ministers need Read on the SessionNotes list in SharePoint. No name redaction in notes (unlike intake). Admin: the notes modal shows "Notes from earlier sessions" (`renderEarlierNotes()`/`earlierNotesFor()`). Admin (2026-10-29.1, Test): Completed Sessions (By recipient) cards get the same "View intake form" (`viewLinkedIntake()`, Back returns to Completed) / "View session notes" pair (`recipientLinksRowFor()`, `openRecipientNotes()`, full-screen `#notesViewModal`, `.nv-*` styles).

- **Portal Refresh + Completed by date** (2026-10-21, at the user's request): a header "Refresh" button (`refreshPortalData()`) reruns `loadAll()` + `loadMessages()` in place, keeping the current tab. Completed Sessions has "By recipient" / "By date" sub-tabs (`completedBy`, `[data-completedby]`, reusing the `.msg-tabs` look); By date is one card per month, newest open, each row showing the recipient name (`completedSessionRow(s, true)`). Messages code selects its own sub-tabs by `[data-msgtab]`, not `.msg-tabs button`, so the two sets don't fight.
- **Portal intake view** (2026-10-06): the minister portal's intake modal (#intakeViewModal) is now full-viewport with a pinned header holding the name, A−/A+ text-size buttons (same phmIntakeTextScale localStorage key as the admin app), Print and Close. Admin app's intake view was deliberately left unchanged.

## Minister notification status for admins (2026-10-26.1, Test; portal + Worker live)
- Prayer Ministers tab (Active sub-tab only) shows who has phone notifications working: `#overviewNotif` summary ("N of M active ministers have notifications on") with All / Needs help / On filters (`overviewNotifFilter`, `setNotifFilter()`), an On/Check/Off chip per minister (`notifChipHtml()`), and a "Phone notifications" device list at the top of each opened card (`notifDevicesHtml()`). On = a device opened in the last 30 days (`NOTIF_STALE_DAYS`) and not blocked; Check = devices exist but all blocked or stale; Off = none.
- The Scheduler reads **PushSubscriptions** directly via Graph (optional list `pushSubs`; hidden if unreadable). `parsePushDevices()` skips MinisterId 0 (admin devices). No new SharePoint columns: `device`, `lastSeen`, `blocked` live inside SubscriptionJSON. Old devices without `device` show a label guessed from the push host (`deviceFromEndpoint()`).
- Portal: `registerPushSubscription()` sends `device` (`pushDeviceLabel()`, iPad detected via touch since iPadOS says Mac) and `replaces` (old endpoint, kept in localStorage `fphm_push_endpoint`). `pushCheckin()` runs on open and on returning to the foreground (max every 6h): re-subscribes if allowed, else calls Worker `/api/push/checkin` with the stored endpoint and `blocked:true`, since browsers drop the subscription when notifications are blocked. Turning the switch off deletes the device.
- Worker: `/api/push/subscribe` stores device/lastSeen and deletes the `replaces` subscription; new `/api/push/checkin`. Needs a Worker deploy; until then the portal calls fail silently and every device shows its push-host label.
- Demo mock seeds PushSubscriptions.
- **Old devices** (2026-10-26.2, Test, at the user's request): `removeOldPushDevices()` deletes any minister device whose lastSeen is older than `NOTIF_REMOVE_DAYS` (90) each time the Scheduler loads, except each minister's most recently seen device, which is never auto-removed (2026-10-28.2, at the user's request: a minister with one device keeps it) (needs the admin's write access to PushSubscriptions; failures just log). Each device line has a Remove link (`removePushDevice()`, confirmed). The Worker already deletes devices the push service reports gone (404/410) whenever it sends.

## Prayer List tab (2026-11-07.1, Test)
- Admin Scheduler tab after Schedule & Planning (`renderPrayerList()`, `prayerListEntries()`): one row per recipient with at least one **Scheduled** session (Waiting/Tentative not counted, Drop-in/Training excluded), next session date/time, Session #, team, soonest first. Past-dated Scheduled sessions not yet marked Completed sort last with a note. Drops off when every session is Completed. Full names shown (admin only).
- Settings > **Prayer List**: tick which ministers may see it; stored in a hand-made **PrayerListAccess** Yes/No column on PrayerMinisters (`PRAYER_LIST_COLUMN`, `ministers[].prayerListAccess`). `resolveSiteAndLists()` checks the column exists via `/columns`; if not, the card shows setup steps. Not used by My FPHM yet (Andrew: no portal changes for now). When it is, decide whether ministers see full names (intake forms hide them).
- **My FPHM Prayer List** (2026-11-07, live): `#navPrayerList`/`renderPrayerList()` in `portal/index.html`, shown only when `me.prayerListAccess` (PrayerListAccess === true; blank/No hidden). Full names (Andrew's choice; `PRAYER_LIST_NAMES` can be 'full'|'initial'|'first'), Session #, next date + time and the team, same rows as the admin tab; no buttons, no intake link (Andrew). Client-side gate only: ministers already have Read on PrayerSessions. A real boundary would need a Worker route.

## Printing from the iPhone/iPad Home Screen apps (2026-11-08.1, production 2026-11-08; portal live)
- iOS Home Screen apps ignore `window.print()` (page and iframes; Andrew hit it on iOS 27.2). When `navigator.standalone === true` (`PRINT_VIA_SHARE`), the intake form's Print (`printIntakeDetail()` in the Scheduler, `printIntakeView()` in My FPHM) calls `printViaShareSheet(el, title)`: it lazy-loads html2canvas 1.4.1 + jsPDF 2.5.1 from cdnjs, renders the content off-screen at 720px wide (`.pdf-render` CSS = the print layout), cuts letter pages between rows, and hands the PDF to `navigator.share` (Print is in the share menu). If iOS says the tap is too old, a "Print or share PDF" button in `#printShareModal` retries. Safari tabs and computers still use `window.print()`. The helper is duplicated in both files. Reports' own Print (new tab) was not changed.

## Statistics tab: ministry statistics report (2026-11-13.1)
- Own main-nav tab `statistics` (`#panel-statistics`, `renderStatistics()`, all `st*` functions just above `generateReport()` in `preview/index.html`), at Andrew's request NOT inside Reports. Built to the approved spec + Leader's Copy .docx (2026-11-12). `buildStatModel(reportDate)` compares Jan 1 to the report date with the same dates last year; last year's full year is context only, never used for a %. Freedom Sessions reuse `isFreedomCompleted()` / `splitNewReturning()`. Sentences are fixed templates (`stS1`…`stS8`), never free text; ministers always alphabetical by last name, never ranked. Rules: growth % only when last year's value is 5+ (`stPct`), "level" = within 10% or ±1 under 10 (`stLevel`), hours one decimal everywhere (Andrew: no rounding in sentences), work weeks = hours/40 to the nearest ½. "Joined the team" = no sessions in all of last year.
- `stChecks()` runs the spec's seven checks (periods shown only); any failure shows `#statChecks` and hides the downloads. Duplicate-recipient check is a heuristic: a one-word name that is the first name of another recipient.
- Charts are drawn on canvas (`stDrawCard/Monthly/Running/Led`, 2.5x scale) and exported as PNG. Word files are built in the browser with the `docx` library (jsDelivr, `DOCX_URL`, loaded on first download): leadership = pages 1 to 3 (no minister names), leader's copy = pages 1 to 5.
- Verified against the reference for 2026-11-12 on a SharePoint export: every Freedom Sessions number matches except minister hours, which are 699.0 (exact) vs 699.1 in the reference (the reference added up rounded minister rows; one 2.25-hour session causes it). Figure 2's caption says "from January" (5 vs 0 is ahead by the rule) where the reference says February.
- **Journey to Freedom** = PrayerSessions items with ApptType `Journey` (add "Journey" as a Choice in SharePoint; Graph writes it either way), added with "+ Journey to Freedom session" at the bottom of the Statistics tab (`preset:'journey'`). Any day, any start/end time (the first run was Tuesday evenings); defaults from a TimeWindows row Kind `Journey` (Settings > Quick Slots, fallback Saturday 9:00 to 13:00). Runs are inferred: sessions in the same year 28 days or less apart are one run, named "2026, first run" by order (`stJourneyRuns`). Never sum participants across sessions. `isGroupAppt()` (Drop-in/Training/Journey) replaces the old inline Drop-in/Training tests everywhere.
- **Attendees** (Number) and **AttendeesProvisional** (Yes/No): two hand-made PrayerSessions columns for Drop-In "Prayer recipients" / Journey "Participants" (`attendeesColumnReady`, checked via `/columns`; form fields hidden and nothing written until both exist). A new Drop-In/Journey session with a past date defaults to Completed (`syncGroupStatusToDate()`).
- **Leader's Note**: optional list `ReportNotes` (Title = report date ISO, Note = plain-text multiline), one item per report date; without the list the Save button is hidden.
- 2026-11-13.2: the Ministry Team table has no "Hours change" column (Andrew: percentages on small numbers mislead, e.g. +200%). Don't add per-minister percentage changes back.

- **Sections to include** (2026-11-19.1, at Andrew's request): a checkbox card (`ST_SECTIONS`, `renderStatSections()`, `stOn(k)`) picks which parts appear: summary, note, monthly chart, running chart, Drop-In, Journey, Ministry Team, Journey ministers by session (last two leader's copy only). Unticked parts are left out of the screen report, both Word files (page breaks only when something precedes) and Download charts; figure numbers renumber (`stFigNumbers()`). Stored per browser in localStorage `fphm_stat_sections_off` as the sections turned OFF, so new sections start ticked. `stSyncDownloads()` hides a download that would be empty.
- **Section order** (2026-12-09.14, Andrew): the same card reorders sections (Up/Down buttons, drag by the number handle via pointer events on `window`, "Reset order"). Stored per browser in localStorage `fphm_stat_sections_order` (`statOrder`, `stOrder()`; unknown/new keys slot in at their default place). Screen, both Word files and chart downloads follow it; `stFigNumbers(withLeaderOnly)` numbers figures in that order (leadership Word passes false). Page grouping: `ST_SCREEN_GROUP` / `ST_WORD_GROUP` (neighbours in the same group share a page; title always on page 1). The provisional-figures note goes on whichever of Drop-In/Journey comes first (`stFirstOn()`).

- **Prayer asked for and received** (2026-12-22.2, Andrew asked to build Peter's "Later: the report" now): section key `prayerType` in `ST_SECTIONS` (screen group 6, Word group 5, own page), `stPrayerModel()` / `stPrayerHtml()` / `stDrawPrayer()` (fig key `prayer`) / Word `W.prayerType`. Own From/To range inside the section (`statPtFrom`/`statPtTo`, screen only, not saved), default last month before the report date, never before `ST_PT_START` 2027-01-01; "Last month" / "Year to date" presets. People = completed Freedom Sessions in range grouped by chain root (follow `prevId` back to Session #1 = the Waiting record), never by name; asked = newest intake call note on any id in that chain, ticks of the question with `reportKey==='request'` (record's own schema, else live `callSchema`), mapped to inner/physical/deliverance/unsure by label words, none ticked = unsure; received = union of `record.received` of that person's in-range session notes. Table: Asked / Received / Asked and received / Received, not asked for; lines for no intake call, unsure, no notes, ground inner healing; coverage "Based on N of M sessions with notes". Ranges over one month add "What people asked for" (request combinations). Deliverance outcomes (person's most recent deliverance session in range) show on screen under a leader's copy label and only in the leader's Word file. Screen-only warnings: no request question marked, Session Notes form not step-by-step, a leftover "requested deliverance" question on the Session Notes form.

- **Prayer section simplified (2027-01-01.10, Peter's spec "Prayer section: simplify the layout", via Andrew; layout only, counts unchanged)**: one opening paragraph (`stPtSentence()`: people with women/men/not recorded, Freedom Sessions, sessions per type, "(based on N of M sessions with notes)" only when some lack notes); main table Asked for / Received / Received, not asked for (`ST_PT_HEADS`); NO chart (the `prayer` figure, `stDrawPrayer()` and its PNG download are gone, figure numbers close up); Church attended unchanged but without its caption; "What people asked for" = request group, People, Year to date (one-month range only), always with "Unsure / not discussed" (mask 0) and "No intake call recorded" (mask -1) rows so it adds up to the people (`stPtCombos()`, `stPtComboRow()`); one Notes block (`stPtNotes()`, third line only for a one-month range) replaces every caption and the old extra lines; leader's copy = Deliverance outcomes + `stPtLeaderLines()` (No session notes yet, Inner healing within deliverance), screen and leader's Word only. The small prayer tables have `min-width:0` so they fit phones. The older descriptions below of sentences, lines, captions and combo columns are superseded.
- **Church attended (monthly summary spec Part 1, 2026-12-31.1/.2)**: locked questions + `reportKey` now work in the intake questions editor too (`lockedProblems()` compares with `window.FPHM_INTAKE_CONFIG`; the intake save applies a *copy* of the draft so the two don't share an object). A "Reports: church attended" card (`renderChurchReportsCard()`, `useChurchForReports()`) marks a one-choice question `reportKey:'church'`, locked, required; `stFindChurchQ()` finds it, and the Statistics prayer section warns until one exists. Intake questions can be `retired:true` ("Don't ask this any more", `retiredToggleHtml()`): `FPHM.isQuestionVisible()` hides them on the form, `renderResponsesHtml()` still shows their old answers, so retire instead of deleting answered questions. **Live form (Peter, 2026-12-31, checked by Andrew 2027-01-01): the old two questions were reworded, not replaced, and their roles SWAPPED: `whatChurch` is now "Which church do you attend?" (Creekside campus choices, locked, reportKey church) and `attendsChurch` is now "Which church?" (text, shown for "Another church"); the `js/formConfig.js` fallback matches (2027-01-01.1).** **For Part 2: older intake responses hold the OLD format: `attendsChurch` = "Yes"/"No", `whatChurch` = free-text church name. Detect old format by `attendsChurch` being exactly "Yes" or "No" (or `whatChurch` not one of the reportKey question's options). Map: "Yes" + `whatChurch` containing "creekside" (any case) = Creekside, campus unknown; "Yes" + any other name = another church; "No" = no church.** New format: `whatChurch` = a campus choice / "Another church" (name in `attendsChurch`) / "I don't currently attend a church" (match by "don" + "attend", apostrophes vary). Old responses (attendsChurch exactly "Yes"/"No") are shown by `renderResponsesHtml()` with the original wording and order ("Do you presently attend a church?" then "What church?"; `OLD_CHURCH_LABELS`, `oldChurchFormat()`, `churchOrder()` in js/formEngine.js, 2027-01-01.2). **Part 2 built 2027-01-01.4 (Andrew asked):** `stPrayerModel()` now uses `stPtLinks()` (PreviousSessionId, else the person's most recent earlier non-group session by name, for old records) and `stPtPeopleIn(from,to,links)`; adds by-sex line (`stPtGenderLine`, RecipientGender from the chain), church table (`stPtChurchOf`/`stPtChurchRows`, intake form via IntakeResponseId on any chain session; rows = each Creekside campus option, campus unknown, another church, no church, not answered (only if any), no intake form; other church names listed for multi-month ranges), sessions per type (`stPtSessionLines`, "X of M sessions with notes", from each session's own `received`), request combinations always shown (single month adds a "Year to date" column, `R.hasYtd`, from Jan 1 of the range's year, never before ST_PT_START), "Asked for, not received so far" column (`notYet` = asked minus both) and the spec's captions; Word file mirrors it. Save-side fix for the spec's pre-check: `openModal()` keeps `existing.prevId` when editing (it used to be wiped to null on every edit), and `onSaveSession()` falls back to `earlierSessionIdFor()` when no link was set (booking from the Waiting List, name typed without picking).

## "Notification sent" on session cards (2026-11-13.4)
- `appNotifyButtonHtml(s)` (used by `waSectionHtml()`) shows "Send app notification" until the team is notified, then green "Notification sent <date> at <time> — tap to re-send". `pushNotifyMinisters()` calls `markAppNotified()` on any successful `booked`/`changed` send (manual or automatic on save). Stored in an optional hand-made PrayerSessions column **AppNotifiedAt** (Date and Time, `appNotifiedColumnReady` via `/columns`); without it the state lives only in memory (`appNotifiedLocal`) until reload.

## Phone error toasts (2026-11-13.8)
- On phones (max-width 640px) every in-form error box (`.errbox[role="alert"]`) is shown in the top toast (`#conflictToast`) and hidden in place (`.toasted`) by a MutationObserver (`watchErrorBoxes()` next to `showConflictToast()`); setup boxes without role="alert", `#statChecks` and `#loadError` are left alone. One-off notices pass `transient=true` to `showConflictToast()`, which on phones hides after 3s; the X closes any toast. The live double-booking warning stays until fixed or closed. Error `alert()`s use `notifyError()` (toast on phones, alert elsewhere); the "couldn't remove from the Prayer Ministers group" alert was kept as an alert because it tells the admin to act by hand. Computers/tablets unchanged. Admin Scheduler only; portal and intake form not changed.
- 2026-11-13 (Andrew: "same experience everywhere"): My FPHM (`portal/index.html`) and the public intake form (`intake/index.html`, CSS in `intake/css/styles.css`, `?v=2026-11-13.1`) got the same phone toast: a standalone `#errToast` with `showErrorToast()` / `notifyError()` (copied into both files; textContent only). Portal: error alerts use `notifyError()`, and the notes and blackout form errors go through `showFormError(box, text)`. Intake: `markInvalid()` keeps the red outline but shows "Please answer the N questions marked in red." as a toast on phones, as does the missing signature; its two error alerts use `notifyError()`. Sign-in screen messages and the load error stay inline.

## Design critique fixes (2026-11-25.4, at Andrew's request after `/impeccable critique`)
- **Phones (<=640px): compact tab bar.** `nav[aria-label="Primary"]` starts with `.nav-compact` (current tab name `#navCurrent`, set in `switchTab()`, + `#navAllTabs` "All tabs"/"Close" button, `toggleAllTabs()`/`setAllTabsOpen()`; `#navAllBadge` mirrors the Messages unread count). Tab buttons are hidden unless the nav has `.tabs-open`; picking a tab closes it. Tab wiring now selects `button[data-tab]` only. Schedule & Planning on phones also hides its help sentence and puts Add to Waiting List / Remove Unused Slots side by side. Tablets/computers unchanged.
- **Prayer Ministers cards:** no icons in the summary row; the opened card starts with labelled `.minister-actions` buttons (Edit, Make inactive/Make active, Delete).
- **Booked cards** (`renderBookedBody()` and `renderUnlinkedSessionCard()`): "Mark Completed" is a primary `.btn` in `.complete-row` above the toolbar; Assign to a Slot is a plain text button; Delete last; name/team not repeated in the body (contact still shown); unlinked cards show "Booked", not the raw status.
- **Slot picker** (`renderSlotPicker()`): "Who should take this slot?" heading, Waiting List first then Pre-Intake (`onWaitingList()`), Pre-Intake names tagged "No intake form yet" (`.ptag-noform`). The availability lines are no longer repeated in the body (the header shows them).
- Andrew declined fixing the head-count fields (`#attendeesRow`) showing on every New Session (`.field-row{display:grid}` overrides `[hidden]`): "no need to change this".

## New look / Classic switch (2026-12-13.2, branch claude/project-thread-ppm5ra, at Andrew's request)
- **2027-01-01.3 (Andrew): the New look is the ONLY look, in the Scheduler and My FPHM.** The header switch and the More-sheet "Switch to the Classic look" item are gone; `<body class="newlook">` is hard-coded in index.html, preview, demo and portal, and `nlInit()` always calls `setLook('new', true)`. Classic code paths (`.classic-only`, `isNewLook()` checks, the old `nav[aria-label="Primary"]`) are still in the file but never show; remove them only as a separate cleanup. My FPHM got the held PR #2 layout (bottom bar on phones, Schedule > Upcoming/Past via `#nlPSub`/`nlPortalSub()`, Blackout Dates labelled Time off, `#range` hidden) minus its switch.
- Andrew approved the consolidated-layout proposal (https://claude.ai/artifact/ShRLmkvMKwDopxYdDWTVMs) except moving stats to Statistics (stats boxes stay on their own tabs). Built as an opt-in layer: a "New look / Classic" switch at the top of the header (`.look-switch`, `setLook()`), saved per device in localStorage `fphm_look` (shared by the Scheduler and My FPHM, same origin). Default is Classic, which is byte-for-byte the old behaviour: everything new keys off `body.newlook`.
- Admin (`index.html`, NEW LOOK script block before `init()`): `#nlNav` (5 tabs + Settings; bottom bar with More on <=640px), `#nlSub` (sub-tabs + tab actions), `#nlSettingsMenu`/`#nlSetHead` (Settings grouped list), `#nlMore` sheet. No panel was moved or duplicated: `nlGo(sec, sub)` opens an existing panel with the right filter, and `nlCurrent()` works out the tab from what's on screen, so `switchTab()`/`renderAll()` just call `nlRefresh()`. Map: Schedule = schedplan with `schedFilter` 'slots' (Upcoming) / 'tobook' (Tentative + Scheduled sessions dated before today, `sessionOverdue()`) / completed By date (Past); Recipients = schedplan 'preintake'/'waiting', prayerlist (Booked), completed By recipient (History), callbackfill (No call notes, while it exists); Intake Forms = intake sub-statuses (Unlinked shown as "To link"); Team = overview / blackouts ("Time off"); Settings = settings sub-views + intake questions (`settingsIntakeFormView`, `showEditor('intake')` uses `#nlIntakeQuestionsHost` there) + changes. Messages is folded into Intake Forms: unread admin messages show a New tag on their form and a badge on the tab; opening the form marks them read.
- My FPHM part is NOT on main yet (Andrew 2026-12-13: Scheduler live, My FPHM waits); it lives on branch claude/project-thread-ppm5ra / draft PR #2 (`portal/index.html`, NEW LOOK block after `switchTab`): quiet text tabs, bottom bar on phones, Completed shown as Schedule > Past (`#nlPSub`, `nlPortalSub()`), Blackout Dates relabelled Time off.
- Not done: deleting the hidden old Schedule/Planning panels; Drop-In/Journey records still also at the bottom of Statistics.
- **2026-12-13.3 (from `/impeccable critique` of the New look, 27/40; Andrew chose all 5 changes):** in-panel words follow the new tab names in New look only via `.nl-only` / `.classic-only` (Intake help + "To link" tag and empty text, "+ Add time off", Prayer List help on Booked, Pre-Intake count "N people", `isNewLook()` in JS). `#nlSub` shows an `h2.nl-title` on Statistics and on the phone Settings list. Schedule has one "+ Add" menu (`nlActionsHtml(sec, sub)`: One session first, hints on every item, Remove unused slots only on Upcoming). Phones: header look switch hidden, "Switch to the Classic look" is in the More sheet; Recipients' bottom-bar label is "People" (`short`); bar labels ellipsis instead of colliding. "No call notes" is no longer a sub-tab: an `.nl-aside` link under Pre-Intake/Waiting ("N people have no intake call notes yet. Show them"), with "Back to Waiting" on that view. More sheet focuses its title on open, traps Tab, returns focus to the bar's More; active sub-tabs/settings items carry aria-current. Switching to New look now calls `renderAll()`.
- **2026-12-13.4 (Andrew):** New look Schedule > To book = the Waiting List first, then held slots ("Slots to book or mark Completed", `#nlHeldTitle`). `nlArrangeToBook(on)` moves the Waiting List block above `#slotsTitle` and back; `renderSchedPlan()` shows it when `schedFilter==='tobook' && isNewLook()`. Tab count = waiting + held. Classic unchanged.
- **2026-12-13.5:** `#nlHeldTitle` hidden via inline `style.display` (its inline `display:flex` beat `[hidden]`, so it showed on Upcoming/Recipients).
- **2026-12-14.1 (second New look critique, 26/40; Andrew chose all 5):** "Remove unused slots" is a red `.nl-danger-link` aside on Schedule > Upcoming, shown only when `allUnusedSlots().length` (Classic `#btnRemoveUnusedSlots` is also hidden when none, in `renderSchedPlan()`). `nlActionsHtml()` gives every tab its action in `#nlSub` (Team: + Add minister / + Add time off clicking the hidden `#btnAddMinister`/`#btnAddBlackout`; Intake: "Intake form link" menu clicking hidden `#btnOpenIntakeForm`/`#btnCopyIntakeLink`), none on Past/Booked/History/No call notes; on phones actions are outlined, right-aligned. **Text size**: `.text-size` in the header + `.nl-more-ts` row in the More sheet (`data-ts`, `data-tsval`), `applyTextScale()` sets `html` CSS `zoom` (steps `TS_STEPS` 90–150%, localStorage `fphm_text_scale`, applies to both looks) and `--tsz`; every vh `max-height` is `calc(Nvh / var(--tsz,1))` so sheets stay on screen when zoomed — keep that for any new vh-sized element. Icon-only buttons got `.btn-label` text (Time off, Days and times, Locations, form editor Up/Down/Delete).

## Shared js/ files are cache-busted (2027-01-01.8)
- index.html, preview/index.html and portal/index.html load `js/formConfig.js`, `js/formEngine.js`, `js/prayerSteps.js` with `?v=<version>`. **Bump that ?v= (all three files) whenever anything in js/ changes**, or devices keep the old copy for up to ~10 min after the page itself updates (Andrew saw "Chief prayer need" in the preview after the rename). intake/index.html was not changed (needs Andrew's OK).

## GitHub Pages publish can stall (2026-12-13)
- The Pages deploy for 2026-12-13.3 failed on GitHub's side, and the next run (.4) sat "queued" for 50+ minutes; the API refuses to cancel or re-run a run that never started (HTTP 409). A new push to main starts a fresh "pages build and deployment" run. Check with `gh api repos/FPHM2026/prayer-scheduler/actions/runs?per_page=3` (the pages/builds API is blocked from cloud sessions).
