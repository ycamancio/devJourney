/**
 * Mein Konto › Photo reading: the person's own OpenRouter API key, which reads photographed devotional entries. The key
 * is sent once and never shown again; the model is the server's (Gemini 3.8 Flash), so there is nothing to choose.
 */
import { ScanText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { hermesApi, type HermesState } from '../../api/client'
import { Button, Buttons, Card, Field } from '../../vendor/nexui'
import { Outcome, useAction } from './kitParts'

export function HermesCard() {
  const { t } = useTranslation()
  const [state, setState] = useState<HermesState | null>(null)
  const [key, setKey] = useState('')
  const action = useAction()
  const { run } = action

  useEffect(() => {
    void hermesApi.state().then(setState, () => undefined)
  }, [])

  const save = () =>
    void run(async () => {
      setState(await hermesApi.save({ key: key.trim() }))
      setKey('')
    }, t('hermes.saved'))

  const forget = () =>
    void run(async () => {
      await hermesApi.forget()
      setState((current) => (current ? { ...current, key_set: false } : current))
    }, t('hermes.forgotten'))

  return (
    <Card id="hermes" icon={ScanText} title={t('hermes.title')} subtitle={t('hermes.text', { host: state?.to ?? 'openrouter.ai' })}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <Field
          label={t('hermes.key')}
          type="password"
          autoComplete="off"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder={state?.key_set ? t('hermes.keyKept') : t('hermes.keyPlaceholder')}
          hints={[t('hermes.keyHint')]}
          maxLength={500}
          mono
        />
        <Buttons>
          <Button kind="primary" icon="Check" type="submit" disabled={!key.trim()} busy={action.busy}>
            {t('common.save')}
          </Button>
          {state?.key_set && (
            <Button kind="danger" icon="Trash2" type="button" onClick={forget} disabled={action.busy}>
              {t('hermes.forget')}
            </Button>
          )}
        </Buttons>
        <Outcome problem={action.problem} done={action.done} values={action.values} />
        {state?.key_set && (
          <p className="m-0 text-sm text-muted" data-hermes-ready>
            {t('hermes.ready', { model: state.model })}
          </p>
        )}
      </form>
    </Card>
  )
}
