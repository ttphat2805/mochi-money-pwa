import { describe, expect, it } from 'vitest'
import { detectDesktopBrowser, detectInstallPlatform, inAppBrowserName } from './pwaInstall'
import { slideOrder } from './onboarding'

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  ipadOS:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  zalo:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/1.0',
  facebookAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.0;]',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  desktopChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

const env = (userAgent: string, maxTouchPoints = 0, standalone = false) => ({ userAgent, maxTouchPoints, standalone })

describe('detectInstallPlatform', () => {
  it('reports installed whenever running standalone', () => {
    expect(detectInstallPlatform(env(UA.iphoneSafari, 5, true))).toBe('installed')
    expect(detectInstallPlatform(env(UA.androidChrome, 5, true))).toBe('installed')
  })

  it('tells iOS Safari from other iOS browsers', () => {
    expect(detectInstallPlatform(env(UA.iphoneSafari, 5))).toBe('ios-safari')
    expect(detectInstallPlatform(env(UA.iphoneChrome, 5))).toBe('ios-other')
  })

  it('treats a touch "Mac" as iPadOS, a real Mac as desktop', () => {
    expect(detectInstallPlatform(env(UA.ipadOS, 5))).toBe('ios-safari')
    expect(detectInstallPlatform(env(UA.ipadOS, 0))).toBe('desktop')
  })

  it('detects in-app browsers before the OS', () => {
    expect(detectInstallPlatform(env(UA.zalo, 5))).toBe('in-app')
    expect(detectInstallPlatform(env(UA.facebookAndroid, 5))).toBe('in-app')
  })

  it('detects Android and desktop', () => {
    expect(detectInstallPlatform(env(UA.androidChrome, 5))).toBe('android')
    expect(detectInstallPlatform(env(UA.desktopChrome))).toBe('desktop')
  })
})

describe('inAppBrowserName', () => {
  it('names the host app', () => {
    expect(inAppBrowserName(UA.zalo)).toBe('Zalo')
    expect(inAppBrowserName(UA.facebookAndroid)).toBe('Facebook')
    expect(inAppBrowserName(UA.androidChrome)).toBe('ứng dụng này')
  })
})

describe('slideOrder', () => {
  it('skips the install step when installed', () => {
    expect(slideOrder('installed')).not.toContain('install')
  })

  it('puts install right after welcome on iOS (separate storage)', () => {
    expect(slideOrder('ios-safari').slice(0, 2)).toEqual(['welcome', 'install'])
    expect(slideOrder('in-app')[1]).toBe('install')
  })

  it('ends with install elsewhere', () => {
    expect(slideOrder('android').at(-1)).toBe('install')
    expect(slideOrder('desktop').at(-1)).toBe('install')
  })
})

describe('detectDesktopBrowser', () => {
  it('tells Chromium, Safari and Firefox apart', () => {
    expect(detectDesktopBrowser(UA.desktopChrome)).toBe('chromium')
    expect(detectDesktopBrowser(UA.ipadOS)).toBe('safari')
    expect(
      detectDesktopBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0'),
    ).toBe('firefox')
    expect(
      detectDesktopBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      ),
    ).toBe('chromium')
  })
})
