# pastehere design review
19 December 2026 · Open for feedback · [Explore eight interactive studies](https://jaceromri.github.io/pastehere.app/mockups.html) · [Standalone HTML](mockups.html)

**Keep the clipboard simple. Show who gets each item, whether it arrived and how to recover from a failure.** The most important question on the sending device is “What will happen if I paste?” On the receiving device it is “Did I get the right thing?” Give those questions the best position on the screen.

## How to explore

[Start](https://jaceromri.github.io/pastehere.app/mockups.html#start) → First room → Pair → Phone shows both sides of onboarding. Choose **Use sample** on the phone. For repeat use, open [Clipboard](https://jaceromri.github.io/pastehere.app/mockups.html#clipboard), attach the sample PDF, search for “studio” and simulate blocked copy via the item menu. In [Failed send](https://jaceromri.github.io/pastehere.app/mockups.html#failed-send), write another draft, then retry the first. Compare Leave room, Clear history and Delete room under Devices.

The phone-width control and theme button apply across the study. Selecting a scene resets its examples. The sample QR pattern is inert. The timer, device actions, transfers, clipboard results and camera are simulated. Use fictional input only. No account, room, storage service or network request is needed to run the downloaded HTML.

## What changed in the second pass

- The invitation and manual fallback now show the two sides of the same handoff. A device illustration, actual app mark, Geist type and distinct file, text and link icons bring the studies closer to the product.
- The initial study replaced prior test sends and ignored an attachment alongside a note. The revised history retains both. A blocked copy has a recovery state, and Retry leaves a newer draft alone.
- Device management now supports editing and separate confirmation paths. The last-device warning changes with room membership. The theme button preserves the current draft and search.
- The sample screens were checked in Chromium at 320, 360, 375, 390, 480, 600, 728 and 1024 CSS pixels for horizontal overflow. A narrow-window walkthrough covered expiry, manual join, retry, attachment, whitespace, search, blocked copy, rename, unpair, last-device warning, Escape and delete. Results apply only to this prototype.

## Basis and limits

Checked core findings against [public revision 166c482](https://github.com/pastehere-app/pastehere.app/tree/166c4821da52e81527676ccd5e59b42935724f1d). Reviewed the two page routes, UI components, theme rules, English strings, locale inventory, pairing design and repository [light](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/docs/screenshot-light.png) and [dark](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/docs/screenshot-dark.png) screenshots. The screenshots are references and may predate current edits. This is a source and visual inspection with published guidance. No live device study, analytics, assistive technology audit or security assessment was performed. Priorities reflect potential harm and task interruption. Frequency is unknown. All study data are fictional. Controls illustrate selected transitions only.

## Research and implications

| Evidence | Decision for pastehere |
|---|---|
| [Apple Universal Clipboard](https://support.apple.com/en-gb/102430) automatically makes copied content available nearby. [Firefox Send Tab](https://support.mozilla.org/en-US/kb/send-tab-firefox-desktop-other-devices) asks users to select a device. | Both expectations are plausible here. Show the actual contract before input. Send to all paired devices, then copy or download on the receiving device. Avoid implying background OS clipboard access or a private one-to-one send. |
| [GOV.UK error messages](https://design-system.service.gov.uk/components/error-message/) preserve entered information and connect errors to specific fields. [MDN on execCommand](https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand) documents its boolean result and deprecated status. | Keep an unsent item at its point of origin. Only confirm copying on a positive result. Offer manual selection if clipboard access fails. |
| [GOV.UK warning buttons](https://design-system.service.gov.uk/components/button/) reserve a strong warning treatment for serious irreversible consequences. [WAI modal pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) covers focus containment, dismissal and initial focus. | Separate routine management from deletion. Use a stable confirmation with focus on Cancel and a verb that names the consequence. |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) covers contrast, reflow, timing, focus, target size and status messages. [WAI listbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) specifies keyboard behavior. | Test complete tasks at narrow widths, with screen readers and keyboard only. A role on a container alone cannot supply the behavior. |
| [web.dev installation patterns](https://web.dev/articles/promote-install) discuss placement and timing. | Offer installation after demonstrated value, with a durable entry in settings. Compare interruptions during first pairing. |

These sources inform the interaction choices. They do not establish that a specific layout converts better. Test the alternatives below.

## Fix first

| Priority and evidence | User impact | Proposed acceptance test |
|---|---|---|
| 1 · [PasteCard](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/paste-card.tsx#L46) clears synchronously. [RoomView](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/room-view.tsx#L532) reports failure later. Both text paths trim content. | A quota or network failure can cost a draft. Leading indentation and trailing newlines can disappear even on success. | Send indented text ending in a newline. Simulate rejection while typing a second draft. Keep both intact in memory, allow retry or discard, and compare the received string byte for byte. Use trim only for the empty check. For uncertain delivery, say “Send unconfirmed” and check history before retrying. |
| 1 · [File paste](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/paste-card.tsx#L60) bypasses the text preference. Drop also sends directly. The preference persists across visits. | A screenshot can leave the device while Send on paste appears off. | Stage pasted, dropped and picked files with filename, size, destination and Remove. Send only on explicit action by default. Keep instant text paste opt-in and visibly active even with a draft. It must leave the draft alone. Test a future instant-file option separately. |
| 1 · [Copy](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/item-card.tsx#L108) ignores a false fallback result. [Toast](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/toast.tsx) lacks live status semantics. | The user can paste an older clipboard value elsewhere after seeing “Copied”. | Deny clipboard access and return false or throw from the fallback. Show “Couldn’t copy. Select the text to copy manually.” Keep selectable content and announce the result once without reading private text aloud. |
| 1 · [Destroy](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/room-admin-panel.tsx#L170) arms for four seconds. Device removal and [Clear all](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/items-list.tsx#L44) use six seconds. | Reading speed affects confirmation. A second activation at the same position can have permanent consequences. | Replace timed arming with explicit review and cancel. Check all scopes below. Escape cancels and restores focus. A double activation of the opener must never confirm. |
| 2 · [Search](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/items-list.tsx#L61) filters only earlier items. | A latest-only match can coexist with an empty earlier result. An unrelated latest card stays above matches. | Search all locally available text and filenames. During filtering show one results list, count and Clear search. Test newest-only, no match, one item, an incoming item and clearing. Never send queries to the server. |

## Journey review and mockup walkthrough

### 01 · Arrival and return

Keep the small mark, no-account promise, language and theme controls. The current headline and connection illustration establish cross-device use. Shorten supporting copy to explain the two actions. Give Create one filled button and Join a visible labeled input. Keep Scan discoverable on supported devices. Test the shorter study against the existing illustration with first-time visitors before removing it.

Keep automatic return for an already paired browser. During slow opening show a stable status, then a retry path on failure. Distinguish invalid URL, valid room on an unpaired device, removed device and deleted room. Give unpaired visitors “Enter pairing code” and explain where to get it. A room URL alone cannot restore access. For a transient load error offer Retry before Create. Keep deployment navigation visually secondary.

### 02–04 · First room and pairing

The current empty state comes below the composer. For one device, put a compact next step above it. For multiple devices with no items, replace setup with “Send something from either device.” Keep standalone use possible. Move Pair into the room heading after setup so people can find it without expanding admin.

Keep QR and manual entry equally available. Label the displaying device and tell people where to act on the other one. Preserve the existing nine digits, groups of three, 90-second lifetime and single-use behavior described in the [pairing design](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/docs/crypto.md). The study timer is illustrative. Show actual remaining time without announcing every second. On expiry remove the stale QR and offer New code. After an unsuccessful attempt explain that a fresh code may be required. Show the newly paired device in the list after the success dialog closes.

On the phone, ask for camera access only after Scan. Retain the scanner’s distinct denied, busy, insecure and missing-camera paths. Put the manual field in reach immediately. Test a single numeric text input with visual grouping against nine separate stops. Preserve leading zeros, grouped paste and correction. Use a visible label. Translate the hard-coded English digit announcements in [CodeInput](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/code-input.tsx). Never include real codes in research artifacts.

### 05 · Daily use

The existing 720px column, newest-first order, explicit image previews and sender names are worth keeping. In the reference screenshots the lower-left panel separates pairing from the main task and leaves a wide gap. The study puts device count and Pair above the composer. Keep connection status visible when settings close. “Encrypted” describes protection. “Reconnecting” describes freshness. Avoid implying a live connection means another device has read an item.

Give content more weight than metadata. Use one primary action per type. Text gets Copy, links get Copy and a separate Open with the hostname visible, files get Download with size and extension. Keep image preview on demand. Preserve text selection, whitespace and line breaks. Expand long snippets inline. Wrap URLs and preserve extensions when shortening filenames. Replace the outer button and nested interactive spans in [ItemCard](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/item-card.tsx#L255) with a list item and sibling controls. Retain a large copy target where it does not interfere with selection.

Keep keyboard Send with Ctrl/Command + Enter and show the shortcut on desktop. Enter inserts a line break. With the phone keyboard open, keep the draft, Send and error in view. Avoid stealing focus when an item arrives. If reading older history, keep the scroll position and offer “New items” instead of shifting the target under a finger.

### 06 · Transfer states

| Event | Visible response | Recovery |
|---|---|---|
| Encrypting or uploading | Stable row per file, filename and real progress when known | Prevent duplicate submission and keep successful siblings |
| Too large or room full | State the configured limit or available space beside that file | Remove file or open Storage, retain other selections |
| Interrupted download or preview | Keep file metadata, show the failed action | Retry, or download directly when only preview failed |
| Connection interrupted | Persistent “Reconnecting · History may be out of date” | Retain local work in memory and refresh history after reconnect |
| Access revoked | Remove protected history and stop retries | Explain loss of access and offer pairing again |

Use transient feedback for success. Keep failures visible until resolved or dismissed. Avoid raw exception messages. Do not persist plaintext drafts, clipboard contents or search terms for convenience.

### 07–08 · Settings and destructive actions

Group device names, this-device marker, rename and pairing first. Support explicit Save and Cancel on touch, Enter and Escape on desktop, and stable labels when names collide. Keep storage visible near capacity even when settings close. Use actual deployment limits. Explain the existing 80% auto-clear threshold before enabling it, including which items can disappear and where. Keep source, installation, theme and language reachable. The studies omit some secondary controls for focus.

| Action | Required distinction |
|---|---|
| Delete item | Identify the item type and shared scope. Avoid repeating sensitive content in a dialog. |
| Clear history | All items disappear. Devices stay paired. Keep separate from Clear search. |
| Unpair | Name the affected device and describe future access. Do not promise erasure of prior downloads or copies. |
| Leave or switch | Explain loss of access on this device. If last, lead with deletion and use “Delete room and join” for a switch. |
| Delete room | Explain loss of history and access everywhere. Offer Cancel first. Avoid stale item counts when live updates are possible. |

## Visual system and inclusive interaction

- Keep Geist, monospace codes, neutral surfaces and the existing light and dark identities. Use 16px editable text, 14px supporting text, a 20–24px room title and a 4/8px spacing scale as starting points. Reduce repeated metadata bands. Reserve a saturated accent for active controls and recovery. Test dark mode separately, including QR on a white field.
- Calculated from [theme tokens](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/app/globals.css), white on danger red #ff3b30 is **3.55:1**, below 4.5:1 for normal text on the armed destroy button. Muted #5b6677 on white is 5.81:1. Faint #cdd5e0 is 1.48:1 and green #34c759 is 2.22:1 on white. Keep faint colors decorative and pair status dots with words. Check actual composited backgrounds, hover, focus and dark variants. Aim for 3:1 for essential control boundaries and states.
- Aim for 44px touch targets on frequent actions. WCAG 2.5.8 uses 24 CSS pixels with exceptions including sufficient spacing. Inspect small rename, close, delete and preview controls. Verify visible focus and no obstruction by sticky panels, toasts or keyboards.
- Standardize [overlay](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/modal-overlay.tsx), [pairing](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/pair-modal.tsx) and scanner behavior. Provide a named dialog, inert background, focus containment, Escape, visible Close and return focus. Announce loading and copy success politely, actionable errors promptly. Avoid automatic reading of item contents.
- Respect reduced motion in component animations as well as CSS. Keep the existing delayed skeleton to avoid flashes. Test rapid incoming items, no animation, 320 CSS px reflow, 200% text and 400% browser zoom. Check landscape phones and safe areas.
- Check all seven languages, especially long German labels and Japanese and Chinese line breaks. Allow action rows to wrap. Test language selection by arrows, Enter and Escape, or use a native select. Preserve room context on locale change. Keep codes left-to-right and isolate mixed-direction user content.
- [InstallPrompt](https://github.com/pastehere-app/pastehere.app/blob/166c4821da52e81527676ccd5e59b42935724f1d/components/install-prompt.tsx) can appear fixed at the bottom when eligible. Keep dismissal persistent. Suppress during pairing, input and recovery. Test an inline invitation after a successful transfer and retain Safari-specific instructions.

## Decisions and validation

1. **Stage files by default?** Recommend yes. Cost is one additional action. Compare repeated file sends with the current direct drop. Ask participants to predict what happens before pasting a screenshot.
2. **Move device management?** Recommend compact header plus settings. Compare against the current persistent desktop panel. Keep the panel if repeat users miss storage warnings or take longer to manage devices.
3. **Keep whole-card copy?** Compare a large labeled action with the existing card. Measure selection mistakes, time to copy and accidental opens. Preserve the faster behavior if selection and keyboard access both work.

Start with five to eight two-device sessions split between new and returning users, including keyboard and screen-reader users. Alternate current and proposed order. Use synthetic data only. Ask participants to pair with camera denied, send formatted text, retrieve the newest match, recover a failed upload, rename a device and leave without deleting the room. Include iOS Safari, Android Chrome and desktop Firefox or Chromium. Record completion, time to first successful copy, retries, unintended sends and predicted deletion scope. Collect observations manually without room URLs, codes, content or filenames. Treat any unexpected send, lost draft, false success or mistaken deletion as a blocker. Use timing as directional evidence with this sample.

Ship independently testable fixes for draft fidelity, truthful copying, search and confirmations first. Validate file staging and navigation before changing defaults. Implement approved copy in every locale, document any changed data flow and add release notes. The mockups are visual studies, not implementation specifications.
