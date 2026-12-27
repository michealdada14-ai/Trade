# Working on the videos: never lose work

This applies to work on `video-studio/`. Chats and their machines are temporary. Only what is pushed to GitHub is kept.

1. **Start:** read `video-studio/PROJECT_NOTES.md`, then `git fetch` and check the working branch named there is up to date.
2. **During:** commit and push after every finished step (a script, a style change, a voice change), not at the end.
   When the user gives feedback or makes a decision, add it to the notes in the same commit.
3. **End:** `git status -sb` must show nothing unpushed. Add one line per finished video to the log in the notes.
4. **If a push is refused:** say so at the start of the reply and send the user a patch file. Do not call the work saved.
5. **When asked about earlier work:** check the notes, every branch, and the other chats, including messages sent
   after a scheduled run finished. Do not say something doesn't exist until all of those are checked.

The repository is public. Never put personal details, private chat text, keys or MP4s in it.
