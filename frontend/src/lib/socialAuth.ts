/**
 * Real Google and Apple sign-in.
 *
 * Both providers work the same way from here: their SDK runs the consent flow
 * in the browser and hands back an **ID token**, a JWT signed by the provider.
 * That token goes to our backend, which verifies the signature against the
 * provider's published keys before believing a word of it. The browser never
 * decides who you are, it only carries the provider's signed claim.
 *
 * Neither SDK is bundled. They are injected on demand, and only when a client
 * id exists for that provider, so a visitor who never opens the sign-in page
 * pays nothing and no third-party script loads on the storefront. Bundling
 * them is not an option anyway: both must be served from the provider's own
 * origin to work.
 */

const GOOGLE_SRC = 'https://accounts.google.com/gsi/client'
const APPLE_SRC =
  'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'

/** What the provider gave us, ready to post to the backend for verification. */
export interface ProviderCredential {
  credential: string
}

export interface ProviderConfig {
  configured: boolean
  client_id: string
}

// --- minimal typings for the two globals the SDKs install ------------------

interface GoogleIdentity {
  accounts: {
    id: {
      initialize(options: {
        client_id: string
        callback: (response: { credential: string }) => void
        auto_select?: boolean
        cancel_on_tap_outside?: boolean
        use_fedcm_for_prompt?: boolean
      }): void
      renderButton(
        parent: HTMLElement,
        options: {
          type?: 'standard' | 'icon'
          theme?: 'outline' | 'filled_blue' | 'filled_black'
          size?: 'small' | 'medium' | 'large'
          text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
          shape?: 'rectangular' | 'pill' | 'circle' | 'square'
          logo_alignment?: 'left' | 'center'
          width?: number
          locale?: string
        },
      ): void
      disableAutoSelect(): void
    }
  }
}

interface AppleAuth {
  auth: {
    init(options: {
      clientId: string
      scope: string
      redirectURI: string
      state?: string
      usePopup: boolean
    }): void
    signIn(): Promise<{ authorization: { id_token: string; code: string } }>
  }
}

declare global {
  interface Window {
    google?: GoogleIdentity
    AppleID?: AppleAuth
  }
}

// --- script loading --------------------------------------------------------

const loading = new Map<string, Promise<void>>()

/** Inject a third-party script once, sharing the promise across callers. */
function loadScript(src: string): Promise<void> {
  const existing = loading.get(src)
  if (existing) return existing

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      // Drop the cached promise so a later attempt can retry rather than
      // resolving instantly against a failed load.
      loading.delete(src)
      reject(new Error(`Could not load ${src}`))
    }
    document.head.appendChild(script)
  })

  loading.set(src, promise)
  return promise
}

// --- Google ----------------------------------------------------------------

/**
 * Render Google's own sign-in button into `parent`.
 *
 * Google's rendered button rather than a lookalike, deliberately. Their brand
 * guidelines require the real mark, spacing and wording, the button handles
 * its own focus and accessibility, and it is the element FedCM and One Tap
 * attach to. A hand-built copy is both against the rules and worse.
 */
export async function renderGoogleButton(
  parent: HTMLElement,
  clientId: string,
  locale: string,
  onCredential: (credential: string) => void,
): Promise<void> {
  await loadScript(GOOGLE_SRC)
  const google = window.google
  if (!google) throw new Error('Google Identity Services did not initialise')

  google.accounts.id.initialize({
    client_id: clientId,
    callback: (response) => onCredential(response.credential),
    // No auto sign-in: a returning visitor should not be silently logged in
    // by a third-party script the moment they open the page.
    auto_select: false,
    cancel_on_tap_outside: true,
  })

  parent.replaceChildren()
  google.accounts.id.renderButton(parent, {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'left',
    // Google measures this in CSS pixels and rejects a percentage, so the
    // caller passes its measured width and re-renders when it changes.
    width: Math.round(Math.min(parent.clientWidth || 320, 400)),
    locale,
  })
}

// --- Apple -----------------------------------------------------------------

/**
 * Run Sign in with Apple and resolve with the ID token.
 *
 * `usePopup` keeps the whole exchange in a popup window, so the storefront is
 * never navigated away and there is no redirect round trip to handle. The
 * redirect URI still has to be registered with Apple and still has to match
 * exactly, popup or not.
 */
export async function signInWithApple(clientId: string): Promise<string> {
  await loadScript(APPLE_SRC)
  const apple = window.AppleID
  if (!apple) throw new Error('Sign in with Apple did not initialise')

  apple.auth.init({
    clientId,
    scope: 'name email',
    redirectURI: `${window.location.origin}/login`,
    usePopup: true,
  })

  const result = await apple.auth.signIn()
  return result.authorization.id_token
}
