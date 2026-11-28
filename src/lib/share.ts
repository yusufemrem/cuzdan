/**
 * Dosyayı kullanıcıya verir. Telefonda paylaş menüsünü açar
 * (iPhone: "Dosyalar'a Kaydet", AirDrop, Mail…); bilgisayarda indirir.
 * Kullanıcı vazgeçerse 'cancelled' döner.
 */
export async function deliverFile(name: string, content: string, mime: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([content], name, { type: mime })
  const touch = window.matchMedia?.('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // Paylaşım reddedildiyse (ör. kullanıcı etkileşimi süresi doldu) indirmeye düş
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
