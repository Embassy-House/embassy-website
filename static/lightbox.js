(() => {
  const marquee = document.querySelector("[data-photo-marquee]")
  if (!marquee) return

  const MOVE_LIMIT = 6
  const TIME_LIMIT = 300
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)")

  const photos = () => [...marquee.querySelectorAll("[data-marquee-item] img")]

  const dialog = document.createElement("dialog")
  dialog.className = "embassy-lightbox"
  dialog.setAttribute("aria-label", "Photo gallery")
  dialog.innerHTML = `
    <figure class="embassy-lightbox__stage">
      <img class="embassy-lightbox__img" alt="" />
    </figure>
    <button type="button" class="embassy-lightbox__nav embassy-lightbox__nav--prev" aria-label="Previous photo">&lsaquo;</button>
    <button type="button" class="embassy-lightbox__nav embassy-lightbox__nav--next" aria-label="Next photo">&rsaquo;</button>
    <button type="button" class="embassy-lightbox__close" aria-label="Close gallery">&times;</button>
    <p class="embassy-lightbox__count"></p>
  `
  document.body.appendChild(dialog)

  const stageImg = dialog.querySelector(".embassy-lightbox__img")
  const count = dialog.querySelector(".embassy-lightbox__count")
  const prevBtn = dialog.querySelector(".embassy-lightbox__nav--prev")
  const nextBtn = dialog.querySelector(".embassy-lightbox__nav--next")
  const closeBtn = dialog.querySelector(".embassy-lightbox__close")

  let index = 0
  let origin = null
  let press = null
  let fadeTimer = 0

  const preload = (i) => {
    const list = photos()
    if (!list.length) return
    for (const n of [i - 1, i + 1]) {
      const img = list[(n + list.length) % list.length]
      const pre = new Image()
      pre.src = img.currentSrc || img.src
    }
  }

  const paint = (i, { fade } = { fade: false }) => {
    const list = photos()
    if (!list.length) return
    index = ((i % list.length) + list.length) % list.length
    const src = list[index]
    const apply = () => {
      stageImg.src = src.currentSrc || src.src
      stageImg.alt = src.alt || ""
      count.textContent = `${index + 1} / ${list.length}`
      stageImg.classList.remove("is-fading")
    }
    if (fade && !reduceMotion.matches) {
      stageImg.classList.add("is-fading")
      window.clearTimeout(fadeTimer)
      const next = new Image()
      next.onload = () => {
        fadeTimer = window.setTimeout(apply, 160)
      }
      next.onerror = apply
      next.src = src.currentSrc || src.src
    } else {
      apply()
    }
    preload(index)
  }

  const canTransition = () =>
    typeof document.startViewTransition === "function" && !reduceMotion.matches

  const tileOnScreen = (img) => {
    if (!img || !img.isConnected) return false
    const r = img.getBoundingClientRect()
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth
  }

  const clearNames = () => {
    stageImg.style.viewTransitionName = ""
    if (origin) origin.style.viewTransitionName = ""
  }

  const open = (img) => {
    const list = photos()
    const i = list.indexOf(img)
    if (i < 0) return
    origin = img
    paint(i)

    const reveal = () => {
      if (!dialog.open) dialog.showModal()
    }

    if (!canTransition()) {
      reveal()
      return
    }

    img.style.viewTransitionName = "embassy-lightbox-photo"
    const vt = document.startViewTransition(() => {
      img.style.viewTransitionName = ""
      stageImg.style.viewTransitionName = "embassy-lightbox-photo"
      reveal()
    })
    vt.finished.finally(clearNames)
  }

  const close = () => {
    if (!dialog.open) return

    const finish = () => {
      if (dialog.open) dialog.close()
      clearNames()
    }

    if (!canTransition() || !tileOnScreen(origin)) {
      finish()
      return
    }

    stageImg.style.viewTransitionName = "embassy-lightbox-photo"
    const vt = document.startViewTransition(() => {
      stageImg.style.viewTransitionName = ""
      origin.style.viewTransitionName = "embassy-lightbox-photo"
      if (dialog.open) dialog.close()
    })
    vt.finished.finally(clearNames)
  }

  const step = (delta) => paint(index + delta, { fade: true })

  marquee.addEventListener("pointerdown", (event) => {
    if (event.button != null && event.button !== 0) return
    const item = event.target.closest?.("[data-marquee-item]")
    const img = item?.querySelector("img")
    press = img
      ? { x: event.clientX, y: event.clientY, t: performance.now(), img }
      : null
  })

  marquee.addEventListener("pointerup", (event) => {
    if (!press) return
    const dx = event.clientX - press.x
    const dy = event.clientY - press.y
    const dt = performance.now() - press.t
    const img = press.img
    press = null
    if (Math.hypot(dx, dy) <= MOVE_LIMIT && dt <= TIME_LIMIT) open(img)
  })

  marquee.addEventListener("pointercancel", () => {
    press = null
  })

  prevBtn.addEventListener("click", (event) => {
    event.stopPropagation()
    step(-1)
  })
  nextBtn.addEventListener("click", (event) => {
    event.stopPropagation()
    step(1)
  })
  closeBtn.addEventListener("click", (event) => {
    event.stopPropagation()
    close()
  })

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close()
  })

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault()
    close()
  })

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      step(-1)
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      step(1)
    } else if (event.key === "Escape") {
      event.preventDefault()
      close()
    }
  })

  let swipe = null
  dialog.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return
    swipe = { x: event.clientX, y: event.clientY }
  })
  dialog.addEventListener("pointerup", (event) => {
    if (!swipe) return
    const dx = event.clientX - swipe.x
    const dy = event.clientY - swipe.y
    swipe = null
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return
    step(dx < 0 ? 1 : -1)
  })
})()
