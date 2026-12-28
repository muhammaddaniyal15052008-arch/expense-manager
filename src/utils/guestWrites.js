// Serialize cooperating same-origin tabs. Do not pretend a storage event is a lock.
export function withGuestWrite(locks, operation) {
  if (!locks?.request) throw Object.assign(new Error('Web Locks unavailable'),{code:'NO_GUEST_LOCK'})
  return locks.request('expenseTracker.guest-write.v1', {mode:'exclusive'}, operation)
}
// Storage parsing normalizes legacy values. Compare the complete normalized
// row captured by the editor/confirmation, not the current React state.
export function changedExpense(records, expected) {
  const found = records.find(row=>row.id===expected.id)
  if (!found) return true
  const keys = new Set([...Object.keys(found),...Object.keys(expected)])
  return [...keys].some(key=>JSON.stringify(found[key])!==JSON.stringify(expected[key]))
}
