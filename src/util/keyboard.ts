/**
 * True when the event is a plain character that a focused editable element
 * consumes as input. Named keys (Escape, Tab, F1, …) and modifier combos
 * return false, so shortcuts keep working from inside fields.
 */
export function isTypedCharacter(event: KeyboardEvent): boolean {
  if (event.key.length !== 1) return false
  if (event.ctrlKey || event.metaKey || event.altKey) return false

  const target = event.target

  if (!(target instanceof HTMLElement)) return false

  if (target.isContentEditable) return true

  const tagName = target.tagName.toLowerCase()
  if (tagName === 'textarea') return true
  if (tagName !== 'input') return false

  const type = (target as HTMLInputElement).type
  return !['button', 'submit', 'checkbox', 'radio'].includes(type)
}

/**
 * True when the event presses `key`, except while that character is being typed into a field.
 *
 * A configured plain-character key (e.g. `q`) is deliberately inert inside inputs,
 * textareas and contenteditable elements so it stays typeable. Consequences when
 * wiring up close/cancel handlers:
 * - such a key fires only when focus is outside a text field (e.g. on the panel/row),
 * - Escape is not a universal fallback: if `close` is remapped to a plain character,
 *   Escape no longer cancels that surface either, and
 * - named keys and modifier combos are never suppressed, so they work from anywhere.
 */
export function isKeybindKey(event: KeyboardEvent, key: string): boolean {
  return !isTypedCharacter(event) && event.key === key
}
