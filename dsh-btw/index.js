/**
 * Host half of By the way.
 *
 * Side conversations share the workspace with the main conversation, so the
 * plugin's only Host responsibility is to make their "read-only" promise a
 * rule instead of a suggestion: every tool call made by an agent whose
 * Session origin is `side` must name a tool in this allowlist.
 */

/** Tools that only inspect state or read the web. Everything else is denied in a side conversation. */
export const READ_ONLY_SIDE_TOOLS = Object.freeze([
  'read',
  'read_image',
  'glob',
  'grep',
  'web_search',
  'web_fetch',
  'list_agents',
  'list_subagent_models',
  'job_list',
  'job_output',
  'schedule_list',
  'schedule_view',
  'get_goal',
  'skill',
  'cordis_inspect',
])

const ALLOWED = new Set(READ_ONLY_SIDE_TOOLS)

export const name = 'local-btw'
export const inject = ['tools']

/**
 * Install the side-conversation read-only tool guard for this plugin's lifetime.
 * @param {import('@deepseek-ai/cordis').Context} ctx Host context carrying the tools service.
 */
export function apply(ctx) {
  ctx.effect(() => ctx.tools.guard((exec) => {
    if (exec.agent?.session.header.origin !== 'side') return undefined
    if (ALLOWED.has(exec.name)) return undefined
    return {
      reason: `This is a read-only side conversation, so the "${exec.name}" tool is disabled here. Answer from existing context and read-only tools. If a change is needed, explain what should change in the main conversation instead.`,
    }
  }), 'btw: read-only guard for side conversations')
}
