# Kids Zone — Game and Storytelling Guide

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the latest source and deployed website for current behaviour, availability, and account requirements.


Kids Zone is a browser-based collection of family-friendly games and creative activities for signed-in ConfigKit members.

## Games

1. Open [Kids Zone](https://huynhw19.github.io/kids-zone.html) and sign in.
2. Use the game search and age filter to find activities.
3. Choose **Play game** on a generated mini-game card.
4. Select an answer to see feedback, then choose **Next round**.

The page now contains 525,000 game entries: 20 hand-built games and 524,980 generated entries. The original 500,000 game IDs remain stable, with 25,000 additional entries numbered 500,001–525,000. The generated entries draw from 37 age-banded mini-game templates covering maths, patterns, spelling, science, geography, logic, animals, shapes, time, nature, space, money, coding, riddles, measurement, kindness, fractions, nature-based multiplication, story sequencing, rhythm, safe choices, number puzzles, environmental care, healthy routines, geometry, coding logic, ocean life, gardening, weather, story structure and music, dinosaurs, kindness, space science, arithmetic and reading comprehension. Generated games are rendered in batches of 100 so mobile browsers do not need to create the entire catalogue at once. The first 5,000 generated games are two-player pass-and-play games; the latest 15,000 are single-player games. Players in pass-and-play mode take turns on the same device; there is no online matchmaking, chat or cross-device multiplayer.

## Rainbow Runner

Rainbow Runner is a 500-level canvas game in `runner-game.html`. Obstacle and star spawning use elapsed-frame countdowns rather than exact floating-point modulo checks, so spawning remains reliable when animation-frame timing is fractional or varies across devices. Pausing cancels and clears the active animation-frame request.

## Interactive Storytelling Studio

The Storytelling Studio adds three connected ways to create and explore:

- **5,000 interactive stories** with searchable titles, age bands, characters, settings, story challenges and branching choices.
- **Choose-your-own-adventure play** with decisions that lead to different scenes and hopeful endings. Children can restart a story or explore another adventure.
- **5,000 storytelling activities** with prompts for character creation, drawing story maps, kindness quests, magical objects, alternate viewpoints, short stories and more.

Stories and activities can be searched by keyword and filtered for ages 3–5, 6–8 and 9–10. Only a small batch of catalogue cards is rendered at a time. The story experience is generated locally in the browser and does not require a separate account, public profile, chat, upload or sharing feature.

Story writing is session-only: the Studio does not save children's free-text writing to a server. Children are reminded not to enter private information such as full names, addresses, school names or passwords. Parents and caregivers are encouraged to explore together and talk about kindness, feelings, safe choices and asking a trusted adult for help.

## Kids Zone World

Kids Zone includes a single World map linking 12 browser-based learning islands:

- Junior Science Lab: safe science knowledge questions.
- Reading Island: vocabulary and story comprehension, with a link to the 50,000-book library.
- Junior Coding Academy: sequencing, patterns, loops and clear instructions.
- Art Mountain: open-ended drawing and imagination prompts.
- Music Academy: rhythm and instrument knowledge.
- World Explorer: geography and map knowledge.
- Dinosaur & History World: fossils, dinosaurs and archaeology.
- Animal Kingdom: habitats, wildlife and adaptations.
- Maths Adventure: arithmetic, fractions, shapes and sequences.
- Build-a-World Studio: open-ended design prompts.
- Kids Quest & Rewards: kindness, safe choices and persistence scenarios.
- Space Academy: Solar System and astronomy questions.

Quiz stations provide multiple-choice feedback and another activity control. Creative stations provide a short text area for an idea; the text remains in the current page session and is not uploaded. The shared progress tracker records completed activity counts and visited island IDs in browser local storage on the current device. It is not synced to a child profile or Supabase. A reset control clears this local progress. These are starter activity sets and generated/reusable learning prompts, not thousands of separately authored lessons or experiments. Children should ask a grown-up before trying any real-world experiment.

## 50,000 Storybook Library

Kids Zone includes a searchable library of 50,000 generated storybook entries. The catalogue is formed from 10 themes, 10 lead characters, 10 settings, 10 positive learning themes and 5 magical objects (10 × 10 × 10 × 10 × 5). Each entry has a distinct catalogue title and a five-page browser-rendered story assembled from original reusable narrative passages. This is a combinatorial storybook collection, not 50,000 separately hand-written manuscripts.

Readers can search titles and story ingredients, filter by theme and age band (3–5, 6–8 and 9–10), browse results in batches, and open a five-page reader with previous/next controls. The catalogue and story text are generated locally in the browser; the feature adds no database tables, external AI calls, accounts, uploads or sharing of children's reading activity.

## Guest access

The game catalogue is available to visitors without signing in. Guest play does not save progress to a child profile. Sign-in remains required for family-linked features such as child-specific saved progress, parent-approved videos and resources. If an account requires an additional security check, the public games remain playable while those account features stay unavailable.

## Age groups and accessibility

- Age filters are available for 3–5, 6–8 and 9–10 across the storytelling catalogues.
- Search and result counts update as the user types or changes the age group.
- Interactive controls are native buttons and form fields and can be used with a keyboard.
- Story scenes and activity feedback use readable text and live status regions.
- The layout adapts to mobile and desktop screens and respects reduced-motion preferences.

## Social Interaction Studio

The Social Interaction Studio provides 168 short, age-banded pretend-play scenarios for ages 3–5, 6–8 and 9–10 (8 original scenarios plus 160 additional scenarios). It includes an on-device progress tracker with per-skill totals and a reset control. Completed scenarios are saved in browser local storage, scoped to the child profile when a child profile is supplied, and are not uploaded to Supabase. Children can practise:
- Making friends and including others.
- Listening, sharing and taking turns.
- Recognising feelings and responding with empathy.
- Solving everyday disagreements with calm, fair choices.
- Keeping personal information private online and asking a trusted adult for help.

Children choose from suggested responses and receive supportive explanations. Scenarios run entirely in the browser: responses are not sent to Supabase, stored in a profile or shared with other users. The activities are learning prompts, not live chat or matchmaking. The existing Kids Messages service remains separate and is available only through the child profile's parent-approved friend connections.

## Family features

Kids Zone uses the site's existing Supabase sign-in flow. Existing family video playlists, child profiles and game progress behavior are unchanged. Generated storytelling content runs locally and does not add new database tables or collect children's story text.

## Development notes

The game catalogue is generated client-side in `kids-zone.html`. It contains 20 hand-built games plus 524,980 generated entries, for 525,000 total. The original 500,000 game IDs are preserved, and 25,000 additional entries (500,001–525,000) use twenty-five new age-banded templates across five additions: Fraction Friends, Nature Numbers, Story Sequencer, Sound & Rhythm, Safe Choice Stars, Puzzle Planet, Eco Explorers, Healthy Habits Hero, Geometry Garden, Code Quest, Ocean Explorers, Garden Guardians, Weather Watchers, Story Studio, Music Makers, Fraction Bakery, Word Detective, Compass Quest, Weather Lab, Pattern Builders, Dinosaur Discoverers, Kindness Crew, Space Scientists, Number Navigator and Reading Rangers. The 37 templates are rendered in batches of 100. The first 5,000 generated entries support two-player pass-and-play; the latest 15,000 are single-player. Game cards are rendered in batches of 100.

The storytelling catalogue is generated client-side from reusable, age-banded templates: 5,000 story records and 5,000 activity records. Story choices and endings are handled in the browser. Story and activity cards are rendered in small batches of 12. No external AI service or user-generated content endpoint is used.


## Family Dashboard storytelling progress

Parents can see a private per-child storytelling summary in the Family Dashboard: completed stories, completed creative activities, recently opened or completed items, age bands and favourites. Children can save a story as a favourite and mark a creative activity finished. The progress record stores catalogue item IDs, titles, age bands, completion state, favourite state and the selected ending—not children's free-text story writing. The `family_storytelling_progress` table is protected by row-level security: parents can read only their own children's records, and a child session can save progress only for its linked child profile. Apply `supabase/migrations/20261112143000_family_storytelling_progress.sql` before using cloud-saved storytelling progress.


## Kids Photo Editor and Gallery

The Kids Zone Photo Editor is available from `photo-booth.html` (linked as **Photo Editor & Booth**). A child can either turn on the device camera with a parent's permission or upload a local JPG, PNG, WEBP or GIF image (maximum 10 MB). The editor offers rotation, brightness, contrast, colour saturation, decorative frames and stickers. Saving exports a decorated JPEG and adds it to the existing **My Photo Gallery**.

The gallery uses IndexedDB in the same browser and device. Images are not uploaded to Supabase or shared with other users. The gallery supports refresh and individual or bulk deletion. Browser site-data clearing can remove saved pictures, so families should keep their own backups of anything important. Parents should supervise photo use and remind children not to include school, address or other identifying details.


## 100-game learning arcade

Kids Zone includes a separate 100-game learning arcade with ten themed groups: maths, reading, science, nature, geography, space, coding, history, music and kindness. Each named game opens a three-question multiple-choice round with feedback and explanations. The catalogue supports search, subject and age filters, and stores completion counts and points locally in the current browser. It does not require a new database table or an external service. The games share a reusable quiz engine and subject question banks; they are distinct themed mini-games, not 100 separately coded game engines.


---

## 🌟 A friendly way to use this guide

Start with the overview and choose the section that matches your task. Read prerequisites before making changes, and check the current implementation when examples may have become outdated. If a feature depends on a role, account, device, or connected service, confirm that requirement first.

### Recommended workflow

1. Identify the goal and the relevant page or feature.
2. Check the current project for an existing implementation.
3. Keep changes focused and preserve existing safety and privacy controls.
4. Test with safe sample data on the relevant device or browser.
5. Record the result, including limitations and anything still awaiting verification.

### 🔐 Safety and privacy

Never put passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes in public source files. Use trusted authorization checks for account data. Avoid unnecessary personal information and redact private details from logs, screenshots, and issue reports. Review user-provided files and external content before using them.

### 🧭 Troubleshooting

Confirm the correct URL, account, device, and deployment. Read the complete error message and determine whether it comes from the browser, application, database, or external provider. Reproduce it with safe sample data and avoid repeating actions that may already have succeeded.

### 📝 Documentation quality

Keep the steps, links, examples, and known limitations aligned with the current feature. Use accessible headings, descriptive links, and plain language. Clearly label plans and assumptions so readers can distinguish them from verified behaviour.

**Thanks for helping make ConfigKit easier for everyone to explore.** 💛

## 500,000-Challenge Mega Arcade

Open the **500,000-Challenge Mega Arcade** from the Kids Zone home page or directly at [kids-arcade.html](https://huynhw19.github.io/kids-arcade.html). It provides 500,000 numbered, browser-generated learning challenges across ten modes: Maths Dash, Word Mix, Pattern Planet, Science Sparks, Nature Quest, Space Explorer, World Mapper, Code Logic, Kindness Quest and Memory Maths. Choose a mode, enter a challenge number, play the next challenge or use the surprise button. Each round provides multiple-choice answers, feedback, hints and explanations.

The 500,000 figure is the number of selectable challenge IDs, not 500,000 separately hand-coded game engines. Challenges are generated locally using reusable mode templates. The arcade does not require an API key, paid service, separate database table or upload of answers and progress. It is separate from the 525,000-entry generated game catalogue described above.
