/** Türkçe yönelme hâli eki: Market'e, Kahve'ye, Ulaşım'a, Tatil'e */
export function dative(word: string): string {
  const w = word.trim()
  const lower = w.toLocaleLowerCase('tr-TR')
  const vowels = lower.match(/[aıoueiöü]/g)
  const last = vowels?.[vowels.length - 1] ?? 'e'
  const back = 'aıou'.includes(last)
  const endsVowel = /[aıoueiöü]$/.test(lower)
  return `${w}'${endsVowel ? 'y' : ''}${back ? 'a' : 'e'}`
}
