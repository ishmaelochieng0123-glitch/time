const API_BASE = "https://api.github.com";
let authToken = sessionStorage.getItem("gh_token") || "";
let allRepos = [];

// DOM Elements
const authSection = document.getElementById("auth-section");
const dashboard = document.getElementById("dashboard");
const navActions = document.getElementById("nav-actions");
const authForm = document.getElementById("auth-form");
const authError = document.getElementById("auth-error");

// Initialize App if token exists
if (authToken) {
  initApp(authToken);
}

// Handle Token Login
authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = document.getElementById("token-input").value.trim();
  authError.textContent = "";
  await initApp(token);
});

// Logout
document.getElementById("logout-btn").addEventListener("click", () => {
  sessionStorage.removeItem("gh_token");
  location.reload();
});

async function ghFetch(endpoint, options = {}) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${authToken}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `GitHub API Error (${res.status})`);
  }

  return res.status === 204 ? null : res.json();
}

async function initApp(token) {
  authToken = token;
  try {
    const user = await ghFetch("/user");
    sessionStorage.setItem("gh_token", token);

    renderProfile(user);
    await loadRepositories();

    authSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    navActions.classList.remove("hidden");
  } catch (err) {
    authError.textContent = "Invalid token or network error: " + err.message;
    sessionStorage.removeItem("gh_token");
  }
}

function renderProfile(user) {
  document.getElementById("avatar").src = user.avatar_url;
  document.getElementById("name").textContent = user.name || user.login;
  document.getElementById("username").textContent = `@${user.login}`;
  document.getElementById("bio").textContent = user.bio || "";
  document.getElementById("followers").textContent = user.followers;
  document.getElementById("following").textContent = user.following;
  document.getElementById("repo-count").textContent = user.public_repos + (user.total_private_repos || 0);
  document.getElementById("location").textContent = user.location ? `📍 ${user.location}` : "";
  document.getElementById("github-link").href = user.html_url;
}

async function loadRepositories() {
  allRepos = await ghFetch("/user/repos?sort=updated&per_page=100");
  renderRepos(allRepos);
}

function renderRepos(repos) {
  const repoList = document.getElementById("repo-list");
  repoList.innerHTML = "";

  if (repos.length === 0) {
    repoList.innerHTML = `<p class="muted">No repositories match your filter.</p>`;
    return;
  }

  repos.forEach((repo) => {
    const card = document.createElement("div");
    card.className = "repo-card";

    card.innerHTML = `
      <div>
        <div class="repo-title-row">
          <a href="${repo.html_url}" target="_blank" class="repo-title">${repo.name}</a>
          <span class="badge">${repo.private ? "Private" : "Public"}</span>
        </div>
        <p class="repo-desc">${repo.description || "No description provided."}</p>
        <div class="repo-meta">
          ${repo.language ? `<span>● ${repo.language}</span>` : ""}
          <span>★ ${repo.stargazers_count}</span>
          <span>⑂ ${repo.forks_count}</span>
          <span>Updated ${new Date(repo.updated_at).toLocaleDateString()}</span>
        </div>
      </div>
      <div>
        <button class="btn btn-secondary" onclick="starRepo('${repo.owner.login}', '${repo.name}')">
          ★ Star
        </button>
      </div>
    `;
    repoList.appendChild(card);
  });
}

// Star a Repository
async function starRepo(owner, repo) {
  try {
    await ghFetch(`/user/starred/${owner}/${repo}`, { method: "PUT" });
    alert(`Starred ${repo}!`);
    await loadRepositories();
  } catch (err) {
    alert("Could not star repository: " + err.message);
  }
}

// Search & Filter
document.getElementById("search-input").addEventListener("input", filterRepos);
document.getElementById("filter-select").addEventListener("change", filterRepos);

function filterRepos() {
  const query = document.getElementById("search-input").value.toLowerCase();
  const type = document.getElementById("filter-select").value;

  const filtered = allRepos.filter((repo) => {
    const matchesName = repo.name.toLowerCase().includes(query);
    const matchesType =
      type === "all" ||
      (type === "public" && !repo.private) ||
      (type === "private" && repo.private);
    return matchesName && matchesType;
  });

  renderRepos(filtered);
}

// Create Repository Modal Controls
const modal = document.getElementById("repo-modal");
document.getElementById("open-modal-btn").addEventListener("click", () => modal.classList.remove("hidden"));
document.getElementById("close-modal-btn").addEventListener("click", () => modal.classList.add("hidden"));

document.getElementById("create-repo-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const createError = document.getElementById("create-error");
  createError.textContent = "";

  const name = document.getElementById("repo-name").value.trim();
  const description = document.getElementById("repo-desc").value.trim();
  const isPrivate = document.querySelector('input[name="visibility"]:checked').value === "private";
  const autoInit = document.getElementById("repo-readme").checked;

  try {
    await ghFetch("/user/repos", {
      method: "POST",
      body: JSON.stringify({
        name,
        description,
        private: isPrivate,
        auto_init: autoInit,
      }),
    });

    modal.classList.add("hidden");
    e.target.reset();
    await loadRepositories();
  } catch (err) {
    createError.textContent = err.message;
  }
});