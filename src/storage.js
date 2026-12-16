// Slike gotovih modela umeju da popune localStorage. Crtež i upit su važniji: kad nema mesta,
// slike se brišu (prave se ponovo kad katalog zatreba) i upis se ponavlja.
export const SHOT_PREFIX = 'mera-shot-'

export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    // Pun prostor ili zabranjeno skladište.
  }
  try {
    Object.keys(localStorage)
      .filter((name) => name.startsWith(SHOT_PREFIX))
      .forEach((name) => localStorage.removeItem(name))
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
