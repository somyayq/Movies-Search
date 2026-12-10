let movieNameRef = document.getElementById("movie-name") as HTMLInputElement;
let searchBtn = document.getElementById("search-btn");
let result = document.getElementById("result") as HTMLElement;
const movieDialog = document.getElementById("movie-dialog") as HTMLDialogElement;
const movieDialogStatus = document.getElementById("movie-dialog-status") as HTMLElement;
const movieDialogDetails = document.getElementById("movie-dialog-details") as HTMLElement;
const movieDialogPoster = document.getElementById("movie-dialog-poster") as HTMLImageElement;
const movieDialogType = document.getElementById("movie-dialog-type") as HTMLElement;
const movieDialogTitle = document.getElementById("movie-dialog-title") as HTMLElement;
const movieDialogMeta = document.getElementById("movie-dialog-meta") as HTMLElement;
const movieDialogOverview = document.getElementById("movie-dialog-overview") as HTMLElement;
const watchRegions = document.getElementById("watch-regions") as HTMLElement;
const tmdbApiBaseUrl =
  (window as Window & { movieFinderApiBaseUrl?: string }).movieFinderApiBaseUrl ||
  "/api/tmdb";

type WatchProvider = {
  provider_name: string;
  logo_path: string;
};

type WatchAvailability = {
  link?: string;
  flatrate?: WatchProvider[];
  free?: WatchProvider[];
  ads?: WatchProvider[];
  rent?: WatchProvider[];
  buy?: WatchProvider[];
};

type WatchProvidersResponse = {
  results?: Record<string, WatchAvailability>;
};

type MovieDetails = {
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  vote_average?: number;
  poster_path?: string | null;
  runtime?: number;
  episode_run_time?: number[];
  genres?: { name: string }[];
};

const dot = document.getElementById("status-dot");
const text = document.getElementById("status-text");

function updateStatus() {
  if (navigator.onLine) {
    dot.classList.remove("offline");
    text.textContent = "Live";
  } else {
    dot.classList.add("offline");
    text.textContent = "Offline";
  }
}

updateStatus();

window.addEventListener("online", updateStatus);
window.addEventListener("offline", updateStatus);

const words = ["movie", "series", "K-drama", "anime", "show", "documentary"];
let index = 0;

const cyclingText = document.getElementById("cycling-text");

setInterval(() => {
  cyclingText.classList.add("fade-out");

  setTimeout(() => {
    index = (index + 1) % words.length;
    cyclingText.textContent = words[index];
    cyclingText.classList.remove("fade-out");
    cyclingText.classList.add("fade-in");

    setTimeout(() => cyclingText.classList.remove("fade-in"), 400);
  }, 500);
}, 2500);

const renderResults = (data: any) => {
  if (data.results?.length) {
    result.innerHTML = `<div class="results-heading"><span>${data.results.length} titles</span><span>TMDB picks</span></div><div class="results-grid">${data.results
      .map((movie: any) => {
        const title = movie.title || movie.name || "Untitled";
        const mediaType =
          movie.media_type === "tv" || (!movie.media_type && movie.name)
            ? "tv"
            : "movie";
        const date =
          movie.release_date || movie.first_air_date || "Release date unknown";
        return `<div class="info" role="button" tabindex="0" data-movie-id="${movie.id}" data-media-type="${mediaType}" aria-label="View details for ${title}">
                <div class="poster-frame">
                    ${movie.poster_path ? `<img src="https://image.tmdb.org/t/p/w300${movie.poster_path}" class="poster" alt="${title} poster">` : `<span class="poster-placeholder">No poster</span>`}
                </div>
                <div class="info-copy">
                    <div class="card-kicker">${movie.media_type === "tv" ? "TV SERIES" : "MOVIE"}</div>
                    <h2>${title}</h2>
                    <div class="details"><span>${date}</span><span class="score">★ ${movie.vote_average?.toFixed(1) || "N/A"}</span></div>
                    <p>${movie.overview || "No overview available."}</p>
                </div>
            </div>`;
      })
      .join("")}</div>`;
  } else {
    result.innerHTML = `<h3 class="msg">No results found</h3>`;
  }
};

const fetchTmdb = async (url: string) => {
  const resp = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.status_message || "TMDB request failed");
  return data;
};

const watchCategories = [
  { key: "flatrate", label: "Subscription" },
  { key: "free", label: "Free" },
  { key: "ads", label: "Free with ads" },
  { key: "rent", label: "Rent" },
  { key: "buy", label: "Buy" },
] as const;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

const renderWatchAvailability = (response: WatchProvidersResponse) => {
  const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
  const regions = Object.entries(response.results || {}).filter(([, availability]) =>
    watchCategories.some(({ key }) => (availability[key]?.length || 0) > 0),
  );

  regions.sort(([left], [right]) =>
    (regionNames.of(left) || left).localeCompare(regionNames.of(right) || right),
  );

  if (!regions.length) {
    return "<p>No streaming availability was returned for any country.</p>";
  }

  return regions
    .map(([code, availability]) => {
      const country = regionNames.of(code) || code;
      const categories = watchCategories
        .map(({ key, label }) => {
          const providers = availability[key] || [];
          if (!providers.length) return "";

          const providerList = providers
            .map(
              (provider) =>
                `<span class="watch-provider">${
                  provider.logo_path
                    ? `<img src="https://image.tmdb.org/t/p/w92${escapeHtml(provider.logo_path)}" alt="" loading="lazy">`
                    : ""
                }<span>${escapeHtml(provider.provider_name)}</span></span>`,
            )
            .join("");

          return `<div class="watch-category"><strong>${label}</strong><div class="watch-provider-list">${providerList}</div></div>`;
        })
        .join("");
      const watchLink =
        availability.link?.startsWith("https://")
          ? `<a href="${escapeHtml(availability.link)}" target="_blank" rel="noopener noreferrer">Open JustWatch</a>`
          : "";

      return `<details class="watch-region"><summary>${escapeHtml(country)} (${escapeHtml(code)})</summary><div class="watch-region-content">${categories}${watchLink}</div></details>`;
    })
    .join("");
};

let dialogCloseTimer: number | null = null;

const openMovieDialog = () => {
  if (dialogCloseTimer !== null) {
    window.clearTimeout(dialogCloseTimer);
    dialogCloseTimer = null;
  }
  if (!movieDialog.open) movieDialog.showModal();
  requestAnimationFrame(() => movieDialog.classList.add("is-visible"));
};

const closeMovieDialog = () => {
  movieDialog.classList.remove("is-visible");
  if (dialogCloseTimer !== null) window.clearTimeout(dialogCloseTimer);
  dialogCloseTimer = window.setTimeout(() => {
    if (movieDialog.open) movieDialog.close();
    dialogCloseTimer = null;
  }, 220);
};

const showMovieDetails = async (movieId: string, mediaType: string) => {
  const mediaPath = mediaType === "tv" ? "tv" : "movie";
  movieDialogDetails.hidden = true;
  movieDialogStatus.textContent = "";

  try {
    const [details, watchData] = (await Promise.all([
      fetchTmdb(`${tmdbApiBaseUrl}/${mediaPath}/${movieId}`),
      fetchTmdb(
        `${tmdbApiBaseUrl}/${mediaPath}/${movieId}/watch/providers`,
      ),
    ])) as [MovieDetails, WatchProvidersResponse];

    const title = details.title || details.name || "Untitled";
    movieDialogType.textContent = mediaPath === "tv" ? "TV SERIES" : "MOVIE";
    movieDialogTitle.textContent = title;
    movieDialogMeta.textContent = [
      details.release_date || details.first_air_date,
      details.vote_average
        ? `TMDB rating ${details.vote_average.toFixed(1)}/10`
        : "",
      details.runtime
        ? `${details.runtime} min`
        : details.episode_run_time?.[0]
          ? `${details.episode_run_time[0]} min per episode`
          : "",
      details.genres?.map(({ name }) => name).join(", "),
    ]
      .filter(Boolean)
      .join(" · ");
    movieDialogOverview.textContent =
      details.overview || "No overview available.";

    if (details.poster_path) {
      movieDialogPoster.src = `https://image.tmdb.org/t/p/w300${details.poster_path}`;
      movieDialogPoster.alt = `${title} poster`;
      movieDialogPoster.hidden = false;
    } else {
      movieDialogPoster.removeAttribute("src");
      movieDialogPoster.alt = "";
      movieDialogPoster.hidden = true;
    }

    watchRegions.innerHTML = renderWatchAvailability(watchData);
    movieDialogDetails.hidden = false;
    openMovieDialog();
  } catch (error) {
    movieDialogStatus.textContent =
      error instanceof Error
        ? `Could not load details: ${error.message}`
        : "Could not load movie details.";
    openMovieDialog();
  }
};

const openMovieDetailsFromCard = (card: HTMLElement) => {
  const movieId = card.dataset.movieId;
  if (movieId) {
    void showMovieDetails(movieId, card.dataset.mediaType || "movie");
  }
};

document
  .getElementById("close-movie-dialog")
  ?.addEventListener("click", closeMovieDialog);

movieDialog.addEventListener("click", (event) => {
  if (event.target === movieDialog) closeMovieDialog();
});

movieDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeMovieDialog();
});

result.addEventListener("click", (event) => {
  const card = (event.target as Element).closest<HTMLElement>(
    ".info[data-movie-id]",
  );
  if (card) openMovieDetailsFromCard(card);
});

result.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const card = (event.target as Element).closest<HTMLElement>(
    ".info[data-movie-id]",
  );
  if (!card) return;

  event.preventDefault();
  event.stopPropagation();
  openMovieDetailsFromCard(card);
});

const getTrending = () => {
  fetchTmdb(`${tmdbApiBaseUrl}/trending/all/day`)
    .then(renderResults)
    .catch((error: Error) => {
      result.innerHTML = `<h3 class="msg">${error.message}</h3>`;
    });
};

let getMovie = () => {
  let MovieName = movieNameRef.value;

  if (MovieName.length <= 0) {
    getTrending();
  } else {
    fetchTmdb(
      `${tmdbApiBaseUrl}/search/movie?query=${encodeURIComponent(MovieName)}`,
    )
      .then((data: any) => {
        renderResults(data);
      })
      .catch((error: Error) => {
        result.innerHTML = `<h3 class="msg">${error.message}</h3>`;
      });
  }
};

// Changed: trigger search only on explicit user action (click/Enter), not on page load.
searchBtn?.addEventListener("click", getMovie);
getTrending();

// Changed: keypress is deprecated; keydown is the modern keyboard event.
window.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !movieDialog.open) {
    getMovie();
  }
});

