/** A refusal that names a limit says it in the sentence: "at most 20 MB", never a raw placeholder. */
import '../i18n'
import { changeLanguage } from '../i18n'
import { errorText } from './errors'

describe('the sentence for an error', () => {
  it('fills in what the server sent along', async () => {
    await changeLanguage('de', false)
    expect(errorText('avatar_too_large', { max_mb: 20 })).toBe('The picture is too large, at most 20 MB.')
    await changeLanguage('en', false)
    expect(errorText('too_large', { max_mb: 16 })).toBe('The file is larger than allowed, at most 16 MB.')
  })

  it('falls back to the general sentence for a code it does not know', async () => {
    await changeLanguage('en', false)
    expect(errorText('no_such_code')).toBe(errorText('internal_error'))
  })

  it("says the codes nexdiary answered with before in the account module's words", async () => {
    await changeLanguage('de', false)
    expect(errorText('name_taken')).toBe('Someone has this username already.')
    expect(errorText('invalid_account_name')).toBe('2 to 64 characters: a to z, digits, dot, hyphen, underscore.')
    expect(errorText('totp_code_wrong')).toBe('The code is wrong.')
    expect(errorText('wrong_credentials')).toBe('Username, email or password is wrong.')
    expect(errorText('password_too_short', { minimum: 12 })).toBe('The password needs at least 12 characters.')
    // A code of a mail that did not go out comes with the post module.
    expect(errorText('mail_auth_refused')).toBe('The mail server refused the user or password.')
    // nexdiary's own sentence where it says more than the module's.
    expect(errorText('not_found')).toBe('Not found, or not open to you.')
  })
})
