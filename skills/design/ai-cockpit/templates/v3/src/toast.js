let timer = 0

export function showToast(message) {
  const el = document.getElementById('optical-toast')
  if (!el) return
  el.textContent = message
  el.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => el.classList.remove('show'), 2500)
}
