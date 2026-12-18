# Ideas: make the hub really easy to use

**The goal:** I'm out and about, I have an idea, I say it into my phone, and it's
in the hub. No typing, no choosing where it goes, no worrying whether it saved.

This is a menu of ideas, not a spec. Build one item at a time.

## How to use this file (for Claude Code)

- Follow `CLAUDE.md`. If anything here conflicts with it, `CLAUDE.md` wins.
- Pick up only the item I ask for. Say in plain English what will change first.
- Tick the box when it's live, and tell me how to check it on my phone.
- This repo is public. My notes, recordings and keys must never be saved in it.

**Size:** S = small, M = medium, L = large or needs something extra set up.
**Needs:** "sync" means the Cloudflare set-up has to be done first.

## Already done

- [x] Slide-out menu on phones, and each app has its own address
- [x] Reopens the last app I used
- [x] Can be added to the Android home screen
- [x] Search and filters in Lists
- [x] One-tap "+ To-do" from ideas and tools
- [x] Backup and restore for the to-do list
- [x] Skip link, visible keyboard focus, and reduced motion in the hub shell

## Start here

The smallest version of "speak it and forget it". It can save on the phone, the
same way the to-do list does now, and sync later.

- [x] **1. Inbox.** One place where every new idea lands, unsorted. (S)
- [x] **2. Big "Add idea" button** on every hub screen, within thumb reach. (S)
- [ ] **3. Speak instead of type.** Tap, talk, and it becomes text. (M)
- [ ] **4. Stops and saves by itself** when I go quiet. No save button. (S)
- [ ] **5. Clear "Saved" message** with Undo, plus a short vibration. (S)
- [ ] **6. Works with no signal.** The hub opens and typed ideas save offline. (M)

## Faster ways in

- [ ] 7. Long-press the hub icon for "New idea" and "New to-do" (S)
- [ ] 8. Share to the hub from any Android app: links, text, songs (M)
- [ ] 9. Snap a photo: posters, receipts, whiteboards (M)
- [ ] 10. Hum an idea: keep the recording, not just the words (M)
- [ ] 11. Keep the original audio, in case the transcript is wrong (M)
- [ ] 12. Message ideas to a private chat bot (L, needs sync)
- [ ] 13. True one-tap recording from a home screen widget or phone button (L)

## Sorting it for me

- [ ] 14. Turn an inbox item into a to-do or project idea with one tap (S)
- [ ] 15. Simple spoken commands: "to-do, buy strings" goes to To-do (S)
- [ ] 16. Spot likely duplicates and offer to merge them (M)
- [ ] 17. Understand dates: "remind me Thursday" (L, reminders need sync)
- [ ] 18. AI gives each idea a title and files it, with one-tap undo (L, needs sync)
- [ ] 19. AI splits one long ramble into separate items (L, needs sync)

## Finding and using things

- [ ] 20. Home screen shows the inbox, top to-dos and latest AI news (M)
- [ ] 21. One search box across everything in the hub (M)
- [ ] 22. Pin favourites to the top (S)
- [ ] 23. Swipe to finish, file or bin, with buttons that do the same (M)
- [ ] 24. Weekly "remember this?" that brings back an old idea (S)
- [ ] 25. "Turn this into a project" button (M)
- [ ] 26. Ask a question out loud: "what was that synth idea?" (L, needs sync)

## Comfort and accessibility

- [ ] 27. Dark mode that follows the phone's setting (S)
- [ ] 28. Text size setting that applies to every app (S)
- [ ] 29. High-contrast mode for bright sunlight (S)
- [ ] 30. Make every button at least 44px tall, with space between them (S)
- [ ] 31. Read notes and summaries aloud (S)
- [ ] 32. Check every screen with Android's TalkBack screen reader (S)
- [ ] 33. Never rely on colour alone to show status (S)

## Trust: never lose anything

- [ ] 34. Undo when deleting a to-do; it currently goes straight away (S)
- [ ] 35. Ask before Restore replaces the current to-do list (S)
- [ ] 36. Bin that keeps deleted things for 30 days (S)
- [ ] 37. One backup button for the whole hub, with a reminder to use it (M)
- [ ] 38. Same data on phone and computer (L, this is the sync set-up)
- [ ] 39. Show "on this phone only" or "synced" on each item (S, after sync)

## Worth knowing before building

- **Saved on the phone isn't backed up.** Clearing Chrome's data wipes it. Do 37
  early, and 38 before relying on this for anything important.
- **Chrome's built-in speech-to-text** is free and quick to add, but it may send
  audio to Google and usually needs a connection. Offline, record audio or type.
- **Transcript and recording together** (3 plus 11) may not work reliably with the
  built-in option. Test on the phone first.
- **Recordings and photos** are too big for where the to-do list is saved now
  (`localStorage`). Use IndexedDB.
- **AI features** need a secret key and may cost money per use. The key must sit in
  a private backend, never in this repo. Ask me before adding any cost.
- **Widgets and phone buttons** (13) can't be done by a website alone. They need a
  small Android app or an automation app such as Tasker.

## Suggested order

1. Items 1 to 6, the "speak it and forget it" version
2. Items 34, 35 and 37, so nothing gets lost
3. Items 7, 8 and 27, quick wins
4. Item 38, sync
5. AI sorting (18 and 19), once there are enough ideas to need it
