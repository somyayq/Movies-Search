var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
let movieNameRef = document.getElementById("movie-name");
let searchBtn = document.getElementById("search-btn");
let result = document.getElementById("result");
const AccessToken = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI3Y2I0MWE5OTc0NTYyMTE4MWM0NDJjNTQ2ODYyODc1MCIsIm5iZiI6MTc4OTU2MzM0Ni4xNzI5OTk5LCJzdWIiOiI2YWFhOTFkMjVhMDUzN2M1MTQ0YmNlODciLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.4zTUjpsMc1Ogye1eTYwieN-EeZKz4w25Lcea3xLNy8o";
const dot = document.getElementById("status-dot");
const text = document.getElementById("status-text");
function updateStatus() {
    if (navigator.onLine) {
        dot.classList.remove("offline");
        text.textContent = "Live";
    }
    else {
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
const renderResults = (data) => {
    var _a;
    if ((_a = data.results) === null || _a === void 0 ? void 0 : _a.length) {
        result.innerHTML = `<div class="results-heading"><span>${data.results.length} titles</span><span>TMDB picks</span></div><div class="results-grid">${data.results.map((movie) => {
            var _a;
            const title = movie.title || movie.name || "Untitled";
            const date = movie.release_date || movie.first_air_date || "Release date unknown";
            return `<div class="info">
                <div class="poster-frame">
                    ${movie.poster_path ? `<img src="https://image.tmdb.org/t/p/w300${movie.poster_path}" class="poster" alt="${title} poster">` : `<span class="poster-placeholder">No poster</span>`}
                </div>
                <div class="info-copy">
                    <div class="card-kicker">${movie.media_type === "tv" ? "TV SERIES" : "MOVIE"}</div>
                    <h2>${title}</h2>
                    <div class="details"><span>${date}</span><span class="score">★ ${((_a = movie.vote_average) === null || _a === void 0 ? void 0 : _a.toFixed(1)) || "N/A"}</span></div>
                    <p>${movie.overview || "No overview available."}</p>
                </div>
            </div>`;
        }).join("")}</div>`;
    }
    else {
        result.innerHTML = `<h3 class="msg">No results found</h3>`;
    }
};
const fetchTmdb = (url) => __awaiter(this, void 0, void 0, function* () {
    const resp = yield fetch(url, {
        cache: "no-store",
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${AccessToken}`
        }
    });
    const data = yield resp.json();
    if (!resp.ok)
        throw new Error(data.status_message || "TMDB request failed");
    return data;
});
const getTrending = () => {
    fetchTmdb("https://api.themoviedb.org/3/trending/all/day")
        .then(renderResults)
        .catch((error) => {
        result.innerHTML = `<h3 class="msg">${error.message}</h3>`;
    });
};
let getMovie = () => {
    let MovieName = movieNameRef.value;
    if (MovieName.length <= 0) {
        getTrending();
    }
    else {
        fetchTmdb(`https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(MovieName)}`)
            .then((data) => {
            renderResults(data);
        })
            .catch((error) => {
            result.innerHTML = `<h3 class="msg">${error.message}</h3>`;
        });
    }
};
// Changed: trigger search only on explicit user action (click/Enter), not on page load.
searchBtn === null || searchBtn === void 0 ? void 0 : searchBtn.addEventListener("click", getMovie);
getTrending();
// Changed: keypress is deprecated; keydown is the modern keyboard event.
window.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        getMovie();
    }
});
