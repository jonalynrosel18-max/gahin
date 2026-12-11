export function download(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Revoked late: some phone browsers read the file after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
