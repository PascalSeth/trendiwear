export function onRouterTransitionStart(href: string) {
  const target = new URL(href, window.location.href)
  if (target.pathname === '/dashboard' || target.pathname.startsWith('/dashboard/')) return
  if (target.origin === location.origin && target.pathname + target.search !== location.pathname + location.search) {
    window.dispatchEvent(new Event('trendizip:navigate'))
  }
}
