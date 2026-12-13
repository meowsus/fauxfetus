# v3.3.0 - December 13, 2026

- Improve & re-enable player logging
- Normalize audio

# v3.2.0 - December 6, 2026

- Rebuild the catalog: comps & splits are first-class releases with their own pages
- Comp & split zips download straight through /dl
- Plug comps into search, player, nav, news & the homepage
- Splits credit the performers; artist pages list "appears on" placements
- Extract UI into @fauxfetus/ui + Storybook
- Add evergreen rolling radio; drawer shows what's playing & up next
- Player bar title links to its release, queue head gets the radio link
- Roll the homepage ledger up per band, columns balance out wide
- Restyle news pages & tighten small-screen homepage hero
- Lighter service worker: stop precaching the audio manifest
- Fix the player crash when skipping between tracks

# v3.1.7 - November 29, 2026

- Totally overhaul linter for maximum reviewability
- Drop ripper, mockups, planning
- Critically analyze and reduce size of AGENTS.md

# v3.1.6 - November 29, 2026

- Detangle the command pipeline

# v3.1.5 - November 28, 2026

- Add safeguards for v3.1.4 issues

# v3.1.4 - November 28, 2026

- 540 track's metadata fixed in an effort to strengthen long running playback
- Stripped useless track artwork from track metadata, delivering 21.8mb less over the wire
- Fix Furrrrrrr's Presidents album

# v3.1.3 - November 27, 2026

- Bump dependencies across the board

# v3.1.2 - November 27, 2026

- Precache diet for service worker reduced install by 52%
- Network-first service of radio queue & search index JSON files
- Immutable css/js hashing, service worker & version.json no-cache
- Cache versioning based on build hash
- Theme-color fix for installable app

# v3.1.1 - November 26, 2026

- Update logo
- Bump node & pnpm

# v3.1.0 - November 24, 2026

- Add The Beuatiful Traps' Wooden Skull

# v3.0.1 - November 16, 2026

- Fixed a build annoyance
- Fixed some wack service worker horseshit

# v3.0.0 - November 16, 2026

- Redesign (V) i_i (V)
- Add Organ of Record

# v2.17.0 - November 14, 2026

- Friggin album & track downloads

# v2.16.1 - August 17, 2026

- Bump various dependencies

# v2.16.0 - August 9, 2026

- Fix validation messaging
- Add Used Friends & Assistant Manager

# v2.15.0 - July 16, 2026

- Add yuge MCB dump

# v2.14.1 - July 8, 2026

- Fix breadcrumbs & SEO reactivity problems

# v2.14.0 - July 5, 2026

- Add @fauxfetus/ripper package
- Add higher quality rips from old CD archive
- Add F's An Adonis, MACOS Live at the Boro, and Wolfenschnitzeltron

# v2.13.0 - June 8, 2026

- Update homepage spacing
- Add real radio play algorithm
- Decouple validation from generation
- Add related artists
- Drastically reduce build time
- Munge artists and albums UIs

# v2.12.1 - May 17, 2026

- I have to go to the store. Please let me release this crap!

# v2.12.0 - May 17, 2026

- Add Voices in the Mist by The Night Owl
- Various dependency updates
- Add easter egg to radio fab
- Add deployment to release script
- Add update toast that probably doesn't work

# v2.11.0 - May 16, 2026

- Further robot ranglin'
- Employ a weighted algorithm for radio track selection
- Finally, probably fix the stupid idiot audio playback issues

# v2.10.0 - May 11, 2026

- Fix typechecking in the service worker
- Separate `check` and `lint` commands
- Add `preview:local` script for sanity checks before deployment
- Leverage Media Session API for PWA playback
- Establish wake-lock to help with browser playback
- Update various markdown dongles

# v2.9.0 - May 07, 2026

- Add contact link to the NavBar
- Move Player drawer trigger to the bottom-right
- Add close button to Player drawer
- Replace hamburger menu with icon links

# v2.8.1 - May 06, 2026

- Update PWA iconography
- Tweak PWA manifest

# v2.8.0 - May 06, 2026

- Shuffle AI crap around
- Fix service worker, probably
- Improve SEO

# v2.7.0 - May 02, 2026

- Release Ugh God catalog

# v2.6.4 - May 02, 2026

- Reduce PWA footprint from ~8GB to ~50k :|

# v2.6.3 - Apr 26, 2026

- Stop loading all radio audio data on load
- Stop loading all catalog data on /artists request

# v2.6.2 - Apr 26, 2026

- Fix player download bug

# v2.6.1 - Mar 15, 2026

- Add "Contact" link to Navbar

# v2.6.0 - Mar 15, 2026

- Add Mr. Pure catalog

# v2.5.0 - Feb 15, 2026

- Update navbar
- Add install button to navbar
- Markdownify the homepage content

# v2.4.0 - Feb 15, 2026

- Add PWA

# v2.3.0 - Feb 15, 2026

- Add Adipem Frumenti, Apples & Cinnamon, Drug from Shit, Satanic Harvest, and Mega Mega

# v2.2.2 - Feb 14, 2026

- Missed a spot...

# v2.2.1 - Feb 14, 2026

- Erase the autistic children :(

# v2.2.0 - Feb 14, 2026

- Add MONKEYKNUCkLER & Pink Panzer albums

# v2.1.1 - Feb 14, 2026

- Add compilation badge to album list

# v2.1.0 - Feb 14, 2026

- Remove theme toggle
- Add audio player
- Add albums from A Three Ring Circus & Plain Jain
- Repurpose track pages

# v2.0.0 - Jan 24, 2026

- Total rewrite of the data generator to better support compilation albums

# v1.6.1 - Dec 30, 2025

- Fix homepage link styling

# v1.6.0 - Dec 30, 2025

- Add The Beautiful Traps & Ugh God, Live at WPRB

# v1.5.1 - Dec 29, 2025

- Add Assisted Living track to Faux Faux Fest '24

# v1.5.0 - Dec 28, 2025

- Artist & album sorting
- Add Faux Fests
- Revert wacky split stuff
- Add Artist search

# v1.4.0 - Dec 21, 2025

- We've got splits!

# v1.3.0 - Dec 21, 2025

- tsconfig cleanup for packages
- Refactor data generation

# v1.2.0 - Dec 20, 2025

- Added Aunt Viv
- Added timeline component
- Updated dark mode to suck less

# v1.1.0 - Dec 14, 2025

- Added basic SEO

# v1.0.2 - Nov 30, 2025

- Configure deploys to work with Apache

# v1.0.1 - Nov 30, 2025

- Fix seeking bug in audio players

# v1.0.0 - Nov 30, 2025

- Initial release
