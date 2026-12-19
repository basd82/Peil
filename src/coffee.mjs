// Only use an explicitly configured PayPal destination, never an Icinga response.
export function coffeeUrl(value) {
  if (!value) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return ''
    if (['paypal.me', 'www.paypal.me'].includes(url.hostname)) {
      return /^\/[a-z0-9._-]+\/?$/i.test(url.pathname) ? url.href : ''
    }
    if (!['paypal.com', 'www.paypal.com'].includes(url.hostname)) return ''
    return /^\/(?:[a-z]{2}\/)?(?:donate(?:\/|$)|ncp\/payment\/|paypalme\/|pay\/)/i.test(url.pathname) ? url.href : ''
  } catch {
    return ''
  }
}
