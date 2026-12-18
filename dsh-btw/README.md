# By the way (`/btw`)

**By the way** adds a Claude Code–style side question to DeepSeek Harness without interrupting the main conversation.

## Use

- Type `/` in the main composer and choose **By the way 侧问** to insert the `/btw` command chip, then type your question and press Enter. Typing `/by`, `/way`, `/bytheway`, or `/侧问` also matches the entry; `/btw` is the canonical command name.
- Type `/btw <your question>` in any started main conversation, including while its turn is still running. Pressing Enter opens a persistent side conversation in the **right Sidebar** beside the main chat and sends your question there.
- Type `/btw` alone to open an empty side conversation and ask your first question in the right-hand composer.
- Keep asking follow-up questions in the side composer; the discussion is a real, saved Session. The main conversation remains visible and continues its own turn.
- `/btw` sends the text after it immediately into a new side conversation. The official `/side` entry, by contrast, opens an empty side conversation (or one with a selection quote) and waits for you to type in its composer. Both share the same read-only side chat and right-Sidebar UI.
- Select message text in the main conversation and choose **Side conversation** to start one with that quote. The official `/side` command, the `Ctrl+Alt+S` shortcut and the right-Sidebar Start card are also available.
- When a side answer is worth keeping, use **Add to main conversation** on the finalized reply. It only fills the main composer as a quoted draft; nothing enters the main context until you send it.
- Side conversations are listed under **Side conversations** in the main session's panel. Closing an unused blank tab silently archives it (its stored history is retained, not deleted); closing a used tab keeps the history available there.

## What is enforced

- **Main stays clean:** `/btw` is a client-side input-trigger source. It never sends a message or a Host command to the main Session. The side child has `origin: 'side'` and its own Session log; only messages you write in the side conversation belong to it.
- **Non-interrupting fork:** the official `sidechat` service forks the main conversation at its latest stored event, including a turn still in progress, without cancelling, queuing into or otherwise changing the main Agent. The fork clears inherited queued input, todos, goals and plan mode.
- **Read-only by construction:** every side-origin Agent's tool calls pass the Host's monotonic tool guard. Only `read`, `read_image`, `glob`, `grep`, `web_search`, `web_fetch`, session/agent read helpers and skill/inspection reads are permitted. `pwsh`, file mutations, subagents/workflows, terminal control, schedules, goal/todo updates, `load_workspace_dependencies` (which may prepare runtime files on first use), and every other tool are denied in a side conversation. The shared workspace is therefore protected from side-chat changes even if the model attempts one.
- **No nesting:** neither a subagent nor an existing side conversation can run `/btw`.
- **Explicit promotion only:** side answers never flow back automatically; **Add to main conversation** only inserts a quote into the main composer draft.

## Dependencies and compatibility

- Built for DeepSeek Harness `0.3.0-rc.3` (`engines.dsh: ^0.3.0-rc.3`).
- Rides on the official `@deepseek-ai/dsh-client-ui-sidechat@0.3.0-rc.3` plugin, which supplies the right-Sidebar side-chat UI, fork service and session panel. Both must be enabled in the same profile. This bundle adds `/btw`, direct question sending and the enforced read-only tool guard on top.
- The official `sidechat` service uses the same read-only guard here, so `/side`, the shortcut and the selection action are read-only too.
- `/btw` currently accepts text questions only. Attachments are refused with the complete draft and its attachments preserved; questions with images can be asked inside the opened side composer if the composed model supports them, though side-chat tools remain read-only.
- Only the window that invokes `/btw` opens the new side tab; open tabs are window-local. Other windows connected to the same Host may see the child in their Session catalog or, after usage, in the main session's **Side conversations** panel.
- If the Host created a child but this window could not list or open its tab, `/btw` best-effort archives the unused child and tells you whether cleanup succeeded. A lost network response after fork remains a residual case where this window never learns the child id (the same limitation as the official sidechat service).

## Files

- `index.js` — Host plugin registering the read-only tool guard.
- `client.js` — Client plugin registering `/btw` on the public input-trigger service, then opening and seeding the side child.
- `cordis.patch.yml` — Loader row inserted by the bundle.
- `locale/`, `icon.svg`, this README — plugin display metadata and artwork.
