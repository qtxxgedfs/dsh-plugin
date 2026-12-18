/**
 * Client half of By the way.
 *
 * Registers the `/btw` slash source directly on the public input-trigger
 * service so an argued line such as `/btw 为什么这样设计？` is consumed by the
 * client and never becomes a main-conversation message. It forks through the
 * official sidechat service, opens the child as a right-Sidebar tab beside the
 * main conversation, and sends the question into the child only.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-btw',
  factory() {
    const NS = 'btw'

    const zh = {
      'label': 'By the way 侧问',
      'description': '输入问题并直接发送到右侧只读侧聊；主线继续运行',
      'input.hint': '输入想问的问题…',
      'title': 'By the way 侧问',
      'createFailed': '无法创建 By the way 小对话，请稍后重试',
      'noTurn': '主对话还没有开始。先发送一条消息，再用 /btw',
      'subagentSource': '子智能体会话中不能创建 By the way 小对话',
      'sideSource': 'By the way 小对话里不能再创建小对话',
      'attachmentsUnsupported': '/btw 暂不支持附件，请直接输入文字问题',
      'openTimeout': '小对话未能及时出现在会话列表中；未使用的副本已自动清理，请再试一次',
      'openFailed': '无法在右侧栏打开小对话；未使用的副本已自动清理，请再试一次',
      'navigatedAway': '主对话已切换，侧问没有打开；请回到原对话后重试',
      'orphanCreated': '小对话已在后台创建，但暂时无法在右侧打开或自动清理；请刷新会话列表，不要重复发送 /btw',
      'sendFailed': '小对话已打开，但问题没有发送成功。请在右侧输入框重新发送，并先清空主输入框里的原草稿，避免重复创建',
    }

    const en = {
      'label': 'By the way',
      'description': 'Ask directly in a read-only side conversation on the right while the main turn keeps running',
      'input.hint': 'What do you want to ask?',
      'title': 'By the way',
      'createFailed': 'Could not create the By the way conversation. Try again.',
      'noTurn': 'The main conversation has not started yet. Send a message first, then use /btw.',
      'subagentSource': 'A subagent conversation cannot start a By the way conversation.',
      'sideSource': 'A By the way conversation cannot start another side conversation.',
      'attachmentsUnsupported': '/btw does not accept attachments yet. Type a text question instead.',
      'openTimeout': 'The side conversation did not appear in the session list in time; its unused copy was cleaned up. Try again.',
      'openFailed': 'Could not open the side conversation in the right Sidebar; its unused copy was cleaned up. Try again.',
      'navigatedAway': 'The main conversation changed, so the side conversation was not opened. Return to the original conversation and try again.',
      'orphanCreated': 'The side conversation was created in the background but could not be opened or cleaned up. Refresh the session list and do not send /btw again.',
      'sendFailed': 'The side conversation opened, but the question was not sent. Send it from the right-hand composer, and clear the original draft in the main composer first to avoid creating a duplicate.',
    }

    const SIDECHAT_ADDRESS = 'dsh-resource://sidechat/session/'
    const LIST_WAIT_MS = 10000

    return {
      // The nested Remote namespace must be declared here: Cordis rejects
      // reading `remote.sidechat` from a context that did not inject it.
      inject: ['inputTriggers', 'sessions', 'sidebarRight', 'locale', 'remote', 'remote.sidechat'],

      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, {
          zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en,
        }), 'btw: dictionaries')
        const t = ctx.locale.bind(NS)
        let disposed = false
        ctx.effect(() => () => { disposed = true }, 'btw: lifetime')
        const addressOf = id => `${SIDECHAT_ADDRESS}${encodeURIComponent(id)}`

        /** Best-effort removal of a child that was forked but never shown or used. */
        const discardUnused = async (sidechat, childId) => {
          try {
            const cleaned = await sidechat.archiveUnused({ sessionId: childId })
            // A successful RPC is not proof of cleanup: the Host reports
            // `archived: false` for a child that is already archived, in use,
            // or otherwise not eligible. Only `true` confirms the cleanup.
            if (!cleaned.ok || cleaned.value?.archived !== true) {
              ctx.logger?.warn?.('btw: could not confirm cleanup of an unused side conversation', cleaned.error ?? cleaned.value)
              return false
            }
            return true
          } catch (error) {
            ctx.logger?.warn?.('btw: could not clean up an unused side conversation', error)
            return false
          }
        }

        /** Report a failure before the child became reachable, cleaning up an unused fork when possible. */
        const failBeforeOpen = async (sidechat, childId, messageKey) => {
          if (sidechat === undefined || childId === undefined) return { kind: 'error', text: t(messageKey) }
          const cleaned = await discardUnused(sidechat, childId)
          return { kind: 'error', text: t(cleaned ? messageKey : 'orphanCreated') }
        }

        /** Wait until the Client catalog announces the child, which the right-Sidebar resource retention needs. */
        const waitListed = (childId) => {
          const { list } = ctx.sessions
          if (list.getSnapshot().byId[childId] !== undefined) return Promise.resolve(true)
          return new Promise((resolve) => {
            let settled = false
            let off = () => {}
            let timer
            const finish = (ok) => {
              if (settled) return
              settled = true
              off()
              clearTimeout(timer)
              resolve(ok)
            }
            off = list.subscribe(() => {
              if (list.getSnapshot().byId[childId] !== undefined) finish(true)
            })
            timer = setTimeout(() => { finish(false) }, LIST_WAIT_MS)
            // The subscription may not have been needed after an intervening catalog update.
            if (list.getSnapshot().byId[childId] !== undefined) finish(true)
          })
        }

        /**
         * Fork, show, and (when present) send the question into the new side child.
         * @param {string} sessionId main conversation id
         * @param {string} question text following /btw
         */
        async function ask(sessionId, question) {
          let sidechat
          let childId
          let opened = false
          try {
            const origin = ctx.sessions.list.getSnapshot().byId[sessionId]?.origin
            if (origin === 'subagent') return { kind: 'error', text: t('subagentSource') }
            if (origin === 'side') return { kind: 'error', text: t('sideSource') }

            sidechat = ctx.remote.sidechat
            if (sidechat === undefined) {
              console.error('btw: remote.sidechat is unavailable')
              return { kind: 'error', text: t('createFailed') }
            }
            const forked = await sidechat.fork({ sessionId, titlePrefix: t('title') })
            if (forked.ok) {
              childId = forked.value.sessionId
            } else {
              const error = forked.error
              if (error.code === 'session/fork-unavailable') return { kind: 'error', text: t('noTurn') }
              if (error.code === 'session/workspace-attach-failed') {
                childId = error.details?.sessionId
              } else {
                console.error('btw: side conversation creation failed', error)
                return { kind: 'error', text: t('createFailed') }
              }
            }
            if (childId === undefined) return { kind: 'error', text: t('createFailed') }

            if (!await waitListed(childId)) return await failBeforeOpen(sidechat, childId, 'openTimeout')
            if (disposed) {
              void discardUnused(sidechat, childId)
              return { kind: 'success' }
            }
            if (ctx.sidebarRight.mounted.getSnapshot() !== sessionId) {
              return await failBeforeOpen(sidechat, childId, 'navigatedAway')
            }

            // The same sidechat tab kind and resource address the official sidechat UI owns.
            const address = addressOf(childId)
            try {
              ctx.sidebarRight.openResourceIn(sessionId, address, { kind: 'sidechat' })
            } catch (error) {
              ctx.logger?.warn?.('btw: opening the right-Sidebar tab failed', error)
              return await failBeforeOpen(sidechat, childId, 'openFailed')
            }
            // openResourceIn is a no-op for a Session whose Sidebar store is not adopted;
            // verify that a real tab now owns the child before sending anything to it.
            await Promise.resolve()
            if (!ctx.sidebarRight.openTabs.getSnapshot().some(
              entry => entry.sessionId === sessionId && entry.contentId === address,
            )) {
              return await failBeforeOpen(sidechat, childId, 'openFailed')
            }
            opened = true
            if (question === '') return { kind: 'success' }

            // A temporary conversation-facet reference exposes the child's Session binding.
            // connection:false adds no event connection; prompt() is a direct Host RPC that
            // reaches only the child's session log. Release it once the RPC settles.
            let reference
            try {
              reference = ctx.sessions.retain(childId, {
                source: 'sidechat', facets: { conversation: true }, connection: false,
              })
              const sent = await reference.binding.session.prompt([{ type: 'text', text: question }], 'queue')
              if (!sent.ok) throw sent.error
            } catch (error) {
              ctx.logger?.warn?.('btw: sending the question into the side conversation failed', error)
              return { kind: 'error', text: t('sendFailed') }
            } finally {
              reference?.release()
            }
            return { kind: 'success' }
          } catch (error) {
            console.error('btw: /btw failed', error)
            if (childId !== undefined && !opened) {
              return await failBeforeOpen(sidechat, childId, 'createFailed')
            }
            return { kind: 'error', text: t('createFailed') }
          }
        }

        const claimFor = sessionId => ({
          name: 'btw',
          token: '/btw ',
          hint: t('input.hint'),
          // No `attachments: true`: the composer's claimed-command pre-gate then
          // refuses attachments before serialization/upload and keeps the draft.
          // `matchEnter` below covers the unclaimed whole-line paste path too.
          submit: async (args, _actx, attachments) => {
            if (attachments.length > 0) return { kind: 'error', text: t('attachmentsUnsupported') }
            return await ask(sessionId, args.trim())
          },
        })

        ctx.effect(() => ctx.inputTriggers.registerSource({
          trigger: '/',
          name: 'btw',
          showGroupTitle: false,
          // The trigger controller calls `.then()` on this return value directly.
          // It must therefore always be a Promise (a synchronous array makes the
          // whole /btw menu group fail with "candidates(...).then is not a function").
          async candidates(_session, req) {
            if (req.position !== 'leading') return []
            const query = req.query.toLowerCase()
            // Match the command name, the visible label, and the spelled-out
            // English phrase so typing `/by`, `/way`, or `/侧问` finds it too.
            const aliases = ['btw', 'by the way', 'bytheway', t('label').toLowerCase()]
            if (!aliases.some(alias => alias.startsWith(query) || alias.includes(query))) return []
            return [{ name: 'btw', label: t('label'), description: t('description'), hint: t('input.hint') }]
          },
          onPick(pick) {
            if (pick.action === 'drill') return undefined
            return { claim: claimFor(pick.session.sessionId) }
          },
          matchSpace(session, token) {
            return token === '/btw' ? { claim: claimFor(session.sessionId) } : undefined
          },
          async matchClaim(session, token) {
            return token === '/btw' ? claimFor(session.sessionId) : undefined
          },
          async matchEnter(session, line, _signal, envelope) {
            if (!/^\/btw(?:\s|$)/u.test(line)) return undefined
            // Fast refusal for a pasted whole-line invocation carrying attachments;
            // the claimed-chip path is refused by the composer before serialization.
            if (envelope.attachments > 0) throw new Error(t('attachmentsUnsupported'))
            return { claim: claimFor(session.sessionId) }
          },
        }), 'btw: /btw slash source')
      },
    }
  },
})
