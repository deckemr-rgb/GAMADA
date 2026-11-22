/**
 * story/StoryButton.tsx — "Putar cerita" in the demo top bar (EAGER, keep it tiny: contract §1.1). Renders nothing for
 * a product without src/demos/<slug>/story.ts (no dead button). A click, or `?cerita=1` on the URL, loads the story
 * chunk + the lazy player, which runs the story and restores the visitor's sandbox afterwards. Never auto-offered:
 * without a click or ?cerita=1 nothing of the story loads (hover / focus only warm the two chunks).
 */
import { Suspense, lazy, useEffect, useState } from 'react'
import { useI18n } from '../../lib/i18n'
import { Button, IconButton } from '../ui/Button'
import { loadPlayer, storyLoader } from './registry'
import type { StoryButtonProps, StoryScript } from './types'

const Player = lazy(loadPlayer)
const LABEL = { id: 'Putar cerita', en: 'Play story' } as const

export function StoryButton({ product, compact }: StoryButtonProps) {
  const label = LABEL[useI18n().lang]
  const [script, setScript] = useState<StoryScript | null>(null)
  const load = storyLoader(product)
  // a failed chunk (offline) changes nothing: the next click retries
  const open = () => void load?.().then((m) => setScript(m.default), () => undefined)
  const warm = () => void Promise.all([load?.(), loadPlayer()]).catch(() => undefined)
  // ?cerita=1 = a click on mount (once per product page)
  useEffect(() => {
    if (new URLSearchParams(location.search).get('cerita') === '1') open()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product])
  if (!load) return null
  const props = { onClick: open, onPointerEnter: warm, onFocus: warm, 'aria-pressed': !!script, 'data-story': 'play' }
  return (
    <>
      {compact ? <IconButton icon="chat" label={label} {...props} /> : <Button size="sm" variant="secondary" icon="play" {...props}>{label}</Button>}
      {script && (
        <Suspense fallback={null}>
          <Player script={script} onClose={() => setScript(null)} />
        </Suspense>
      )}
    </>
  )
}
