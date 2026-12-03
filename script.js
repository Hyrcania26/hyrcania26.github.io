(() => {
  "use strict";

  const CATEGORY_LABELS = {
    trees: "درختان",
    shrubs: "درختچه‌ها",
    herbs: "گیاهان علفی",
    mosses: "خزه‌ها",
    fungi: "قارچ‌ها"
  };

  const state = {
    posts: [],
    activeCategory: "all",
    query: ""
  };

  const postsGrid = document.getElementById("postsGrid");
  const searchInput = document.getElementById("searchInput");
  const totalPosts = document.getElementById("totalPosts");
  const categoryButtons = [...document.querySelectorAll("[data-category]")];

  const lightbox = document.getElementById("lightbox");
  const lightboxImage = document.getElementById("lightboxImage");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");

  const zoomInButton = document.getElementById("zoomIn");
  const zoomOutButton = document.getElementById("zoomOut");
  const zoomResetButton = document.getElementById("zoomReset");

  // ==========================================
  // IMAGE ZOOM AND PAN SETTINGS
  // ==========================================

  const MIN_ZOOM = 1;
  const MAX_ZOOM = 5;
  const ZOOM_STEP = 0.25;

  let zoomLevel = 1;
  let panX = 0;
  let panY = 0;

  const activePointers = new Map();

  let pinchStartDistance = 0;
  let pinchStartZoom = 1;
  let dragStart = null;


  // ==========================================
  // GENERAL FUNCTIONS
  // ==========================================

  function faNumber(value) {
    return new Intl.NumberFormat("fa-IR").format(value);
  }


  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }


  function validCoordinates(coordinates) {

    if (!coordinates || typeof coordinates !== "object") {
      return null;
    }

    const latitude = Number(
      coordinates.latitude ?? coordinates.lat
    );

    const longitude = Number(
      coordinates.longitude ??
      coordinates.lon ??
      coordinates.lng
    );

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return null;
    }

    if (
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return null;
    }

    return {
      latitude,
      longitude
    };
  }


  function formatDate(value) {

    if (!value) return "";

    const date = new Date(`${value}T12:00:00`);

    if (Number.isNaN(date.getTime())) {
      return escapeHTML(value);
    }

    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(date);
  }


  // ==========================================
  // POST FILTERING AND SEARCH
  // ==========================================

  function getFilteredPosts() {

    const query = state.query
      .trim()
      .toLocaleLowerCase("fa-IR");

    return state.posts.filter(post => {

      const categoryMatch =
        state.activeCategory === "all" ||
        post.category === state.activeCategory;

      const searchText = [
        post.title,
        post.scientificName,
        post.description,
        post.location,
        post.photographer
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fa-IR");

      return categoryMatch &&
        (!query || searchText.includes(query));
    });
  }


  // ==========================================
  // CATEGORY COUNTS
  // ==========================================

  function updateCounts() {

    totalPosts.textContent = faNumber(state.posts.length);

    document.querySelector(
      '[data-count="all"]'
    ).textContent = faNumber(state.posts.length);

    Object.keys(CATEGORY_LABELS).forEach(category => {

      const count = state.posts.filter(
        post => post.category === category
      ).length;

      const element = document.querySelector(
        `[data-count="${category}"]`
      );

      if (element) {
        element.textContent = faNumber(count);
      }

    });
  }


  // ==========================================
  // CREATE POST CARD
  // ==========================================

  function createCard(post, index) {

    const category =
      CATEGORY_LABELS[post.category] || "سایر";

    const title = escapeHTML(
      post.title || "بدون عنوان"
    );

    const scientificName = escapeHTML(
      post.scientificName || ""
    );

    const image = escapeHTML(
      post.image || ""
    );

    const description = escapeHTML(
      post.description || ""
    );

    const location = escapeHTML(
      post.location || ""
    );

    const photographer = escapeHTML(
      post.photographer || ""
    );

    const date = formatDate(post.date);

    return `
      <article class="post-card">

        <div class="photo-frame">

          <img
            class="post-image"
            src="${image}"
            alt="${title}"
            loading="lazy"
            data-image-index="${index}"
          >

          <div class="image-fallback">
            تصویر بارگذاری نشد؛ مسیر فایل را بررسی کنید.
          </div>

          <span class="post-number">
            HYR · ${String(index + 1).padStart(3, "0")}
          </span>

        </div>

        <div class="card-body">

          <div class="post-topline">

            <span class="category-pill">
              ${escapeHTML(category)}
            </span>

            ${
              date
                ? `<time class="post-date" datetime="${escapeHTML(post.date)}">${date}</time>`
                : ""
            }

          </div>

          <h3 class="post-title">
            ${title}
          </h3>

          ${
            scientificName
              ? `<p class="scientific-name">${scientificName}</p>`
              : ""
          }

          ${
            description
              ? `<p class="post-description">${description}</p>`
              : ""
          }

          ${
            location
              ? `
                <div class="post-location">
                  <span class="pin" aria-hidden="true">⌖</span>
                  <span>${location}</span>
                </div>
              `
              : ""
          }

          <div class="gps-row" data-gps-index="${index}">

            <span class="gps-label">
              مختصات:
            </span>

            <span class="gps-status">
              در حال خواندن اطلاعات مکانی عکس…
            </span>

          </div>

          ${
            photographer
              ? `<div class="contributor">ثبت و عکاسی: ${photographer}</div>`
              : ""
          }

        </div>

      </article>
    `;
  }


  // ==========================================
  // RENDER POSTS
  // ==========================================

  function renderPosts() {

    const filtered = getFilteredPosts();

    if (!filtered.length) {

      const hasAnyPosts = state.posts.length > 0;

      postsGrid.innerHTML = `

        <div class="empty-state">

          <div class="empty-symbol" aria-hidden="true">
            ${hasAnyPosts ? "⌕" : "❧"}
          </div>

          <strong>
            ${
              hasAnyPosts
                ? "موردی پیدا نشد"
                : "آرشیو آماده ثبت نخستین تصویر است"
            }
          </strong>

          <p>
            ${
              hasAnyPosts
                ? "عبارت جست‌وجو یا دسته‌بندی انتخاب‌شده را تغییر دهید."
                : "تصاویر گونه‌ها را در پوشه مربوط قرار دهید و اطلاعات هر تصویر را به فایل posts.json اضافه کنید."
            }
          </p>

        </div>
      `;

      postsGrid.setAttribute("aria-busy", "false");

      return;
    }


    postsGrid.innerHTML = filtered
      .map((post, index) => createCard(post, index))
      .join("");

    postsGrid.setAttribute("aria-busy", "false");


    postsGrid.querySelectorAll(".post-image").forEach(image => {

      image.addEventListener("error", () => {

        image
          .closest(".photo-frame")
          ?.classList.add("has-error");

      });

      image.addEventListener("click", () => {
        openLightbox(image);
      });

    });


    filtered.forEach((post, index) => {
      resolveGPS(post, index);
    });

  }


  // ==========================================
  // EXTRACT GPS FROM IMAGE
  // ==========================================

  async function resolveGPS(post, index) {

    const row = postsGrid.querySelector(
      `[data-gps-index="${index}"]`
    );

    if (!row) return;

    const status = row.querySelector(".gps-status");

    // Check manually entered coordinates first.

    let coordinates = validCoordinates(
      post.coordinates
    );


    // Read GPS from image EXIF if coordinates
    // are not manually entered.

    if (!coordinates && window.exifr && post.image) {

      try {

        const imageURL = new URL(
          post.image,
          document.baseURI
        ).href;

        coordinates = validCoordinates(
          await window.exifr.gps(imageURL)
        );

      } catch (error) {

        console.warn(
          "Could not read photo GPS metadata:",
          post.image,
          error
        );

      }

    }


    if (!row.isConnected) return;


    if (coordinates) {

      const {
        latitude,
        longitude
      } = coordinates;


      const mapURL =
        `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`;


      status.outerHTML = `
        <span class="gps-values">
          ${latitude.toFixed(5)}, ${longitude.toFixed(5)}
        </span>
      `;


      const link = document.createElement("a");

      link.className = "map-link";
      link.href = mapURL;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "نقشه";

      row.appendChild(link);

    } else {

      status.textContent =
        "مختصات GPS در فایل عکس پیدا نشد";

      status.title =
        "برای نمایش خودکار، عکس باید دارای اطلاعات مکانی EXIF باشد؛ یا مختصات را دستی در posts.json وارد کنید.";

    }

  }


  // ==========================================
  // IMAGE ZOOM FUNCTIONS
  // ==========================================

  function updateLightboxZoom() {

    zoomLevel = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, zoomLevel)
    );


    if (zoomLevel === MIN_ZOOM) {

      panX = 0;
      panY = 0;

    }


    lightboxImage.style.transform =
      `translate3d(${panX}px, ${panY}px, 0) scale(${zoomLevel})`;


    lightbox.classList.toggle(
      "is-zoomed",
      zoomLevel > MIN_ZOOM
    );


    zoomResetButton.textContent =
      `${Math.round(zoomLevel * 100)}%`;


    zoomOutButton.disabled =
      zoomLevel <= MIN_ZOOM;


    zoomInButton.disabled =
      zoomLevel >= MAX_ZOOM;

  }


  function setLightboxZoom(value) {

    zoomLevel = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, value)
    );

    updateLightboxZoom();

  }


  function resetLightboxZoom() {

    zoomLevel = MIN_ZOOM;

    panX = 0;
    panY = 0;

    activePointers.clear();

    pinchStartDistance = 0;
    pinchStartZoom = MIN_ZOOM;

    dragStart = null;

    updateLightboxZoom();

  }


  // ==========================================
  // OPEN IMAGE
  // ==========================================

  function openLightbox(image) {

    resetLightboxZoom();

    lightboxImage.src =
      image.currentSrc || image.src;

    lightboxCaption.textContent =
      image.alt || "Hyrcania";

    lightbox.classList.add("is-open");

    lightbox.setAttribute(
      "aria-hidden",
      "false"
    );

    document.body.style.overflow = "hidden";

    lightboxClose.focus();

  }


  // ==========================================
  // CLOSE IMAGE
  // ==========================================

  function closeLightbox() {

    lightbox.classList.remove("is-open");

    lightbox.setAttribute(
      "aria-hidden",
      "true"
    );

    lightboxImage.src = "";

    resetLightboxZoom();

    document.body.style.overflow = "";

  }


  // ==========================================
  // POINTER DISTANCE
  // ==========================================

  function pointerDistance(pointA, pointB) {

    return Math.hypot(
      pointA.x - pointB.x,
      pointA.y - pointB.y
    );

  }


  // ==========================================
  // MOUSE WHEEL ZOOM
  // ==========================================

  lightbox.addEventListener("wheel", event => {

    if (
      !lightbox.classList.contains("is-open") ||
      event.target !== lightboxImage
    ) {
      return;
    }

    event.preventDefault();

    setLightboxZoom(
      zoomLevel +
      (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)
    );

  }, {
    passive: false
  });


  // ==========================================
  // DOUBLE CLICK ZOOM
  // ==========================================

  lightboxImage.addEventListener("dblclick", () => {

    setLightboxZoom(
      zoomLevel > MIN_ZOOM
        ? MIN_ZOOM
        : 2.5
    );

  });


  // ==========================================
  // POINTER DOWN
  // MOUSE DRAG / MOBILE PINCH
  // ==========================================

  lightboxImage.addEventListener("pointerdown", event => {

    if (
      event.pointerType === "mouse" &&
      event.button !== 0
    ) {
      return;
    }

    event.preventDefault();


    try {

      lightboxImage.setPointerCapture(
        event.pointerId
      );

    } catch (error) {

      // Pointer capture may not be available
      // in some older browsers.

    }


    activePointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY
    });


    if (activePointers.size === 2) {

      const points = [
        ...activePointers.values()
      ];

      pinchStartDistance = pointerDistance(
        points[0],
        points[1]
      );

      pinchStartZoom = zoomLevel;

      dragStart = null;

    } else if (zoomLevel > MIN_ZOOM) {

      dragStart = {

        pointerId: event.pointerId,

        startX: event.clientX,
        startY: event.clientY,

        startPanX: panX,
        startPanY: panY

      };

    }

  });


  // ==========================================
  // POINTER MOVE
  // IMAGE MOVEMENT AND PINCH ZOOM
  // ==========================================

  lightboxImage.addEventListener("pointermove", event => {

    if (!activePointers.has(event.pointerId)) {
      return;
    }


    activePointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY
    });


    // Two-finger pinch zoom.

    if (activePointers.size >= 2) {

      const points = [
        ...activePointers.values()
      ];

      const distance = pointerDistance(
        points[0],
        points[1]
      );


      if (pinchStartDistance > 0) {

        setLightboxZoom(
          pinchStartZoom *
          distance /
          pinchStartDistance
        );

      }

      return;

    }


    // Drag image with mouse or one finger.

    if (
      dragStart &&
      dragStart.pointerId === event.pointerId &&
      zoomLevel > MIN_ZOOM
    ) {

      panX =
        dragStart.startPanX +
        event.clientX -
        dragStart.startX;


      panY =
        dragStart.startPanY +
        event.clientY -
        dragStart.startY;


      updateLightboxZoom();

    }

  });


  // ==========================================
  // POINTER UP
  // ==========================================

  function endLightboxPointer(event) {

    activePointers.delete(event.pointerId);


    if (activePointers.size < 2) {
      pinchStartDistance = 0;
    }


    if (
      activePointers.size === 1 &&
      zoomLevel > MIN_ZOOM
    ) {

      const [
        pointerId,
        point
      ] = [
        ...activePointers.entries()
      ][0];


      dragStart = {

        pointerId,

        startX: point.x,
        startY: point.y,

        startPanX: panX,
        startPanY: panY

      };

    } else {

      dragStart = null;

    }

  }


  lightboxImage.addEventListener(
    "pointerup",
    endLightboxPointer
  );


  lightboxImage.addEventListener(
    "pointercancel",
    endLightboxPointer
  );


  // ==========================================
  // ZOOM BUTTONS
  // ==========================================

  zoomInButton.addEventListener("click", () => {

    setLightboxZoom(
      zoomLevel + ZOOM_STEP
    );

  });


  zoomOutButton.addEventListener("click", () => {

    setLightboxZoom(
      zoomLevel - ZOOM_STEP
    );

  });


  zoomResetButton.addEventListener(
    "click",
    resetLightboxZoom
  );


  // ==========================================
  // CATEGORY BUTTONS
  // ==========================================

  categoryButtons.forEach(button => {

    button.addEventListener("click", () => {

      state.activeCategory =
        button.dataset.category;


      categoryButtons.forEach(item => {

        const active = item === button;

        item.classList.toggle(
          "is-active",
          active
        );

        item.setAttribute(
          "aria-pressed",
          String(active)
        );

      });


      renderPosts();

    });

  });


  // ==========================================
  // SEARCH
  // ==========================================

  searchInput.addEventListener("input", event => {

    state.query = event.target.value;

    renderPosts();

  });


  // ==========================================
  // CLOSE LIGHTBOX EVENTS
  // ==========================================

  lightboxClose.addEventListener(
    "click",
    closeLightbox
  );


  lightbox.addEventListener("click", event => {

    if (event.target === lightbox) {
      closeLightbox();
    }

  });


  // ==========================================
  // KEYBOARD CONTROLS
  // ==========================================

  document.addEventListener("keydown", event => {

    if (!lightbox.classList.contains("is-open")) {
      return;
    }


    if (event.key === "Escape") {

      closeLightbox();

    } else if (
      event.key === "+" ||
      event.key === "="
    ) {

      setLightboxZoom(
        zoomLevel + ZOOM_STEP
      );

    } else if (event.key === "-") {

      setLightboxZoom(
        zoomLevel - ZOOM_STEP
      );

    } else if (event.key === "0") {

      resetLightboxZoom();

    }

  });


  // ==========================================
  // INITIALIZE WEBSITE
  // ==========================================

  async function init() {

    try {

      const response = await fetch(
        "posts.json",
        {
          cache: "no-cache"
        }
      );


      if (!response.ok) {

        throw new Error(
          `HTTP ${response.status}`
        );

      }


      const posts = await response.json();


      if (!Array.isArray(posts)) {

        throw new Error(
          "posts.json باید شامل یک آرایه باشد."
        );

      }


      state.posts = posts.filter(post =>

        post &&
        CATEGORY_LABELS[post.category] &&
        post.image &&
        post.title

      );


      updateCounts();

      renderPosts();


    } catch (error) {

      console.error(
        "Could not load posts.json:",
        error
      );


      postsGrid.innerHTML = `

        <div class="error-state">

          <strong>
            فایل آرشیو بارگذاری نشد.
          </strong>

          <p>
            وجود فایل posts.json در کنار index.html
            و معتبر بودن ساختار JSON را بررسی کنید.
          </p>

        </div>

      `;


      postsGrid.setAttribute(
        "aria-busy",
        "false"
      );

    }

  }


  // Start website.

  init();

})();
