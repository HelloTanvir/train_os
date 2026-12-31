/** Downloads every workout, with its times on this phone's clock. */
export function downloadHistory(): void {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  const link = document.createElement('a')
  link.href = `/settings/export?${new URLSearchParams({ timeZone })}`
  link.click()
}
