const PRICE_URL = "https://interview.switcheo.com/prices.json";
const ICON_BASE =
  "https://raw.githubusercontent.com/Switcheo/token-icons/main/tokens";

const state = {
  tokens: [],
  priceMap: {},
  fromSymbol: "USDC",
  toSymbol: "SWTH",
  amount: "",
  lastUpdated: null,
  loadingPrices: false,
};

const elements = {
  form: document.getElementById("swap-form"),
  amountInput: document.getElementById("input-amount"),
  outputInput: document.getElementById("output-amount"),
  submitBtn: document.getElementById("submit-btn"),
  rateText: document.getElementById("rate-text"),
  slippageText: document.getElementById("slippage-text"),
  errorBox: document.getElementById("form-error"),
  fromHint: document.getElementById("from-price-hint"),
  toHint: document.getElementById("to-price-hint"),
  priceStatus: document.getElementById("price-status"),
  refreshBtn: document.getElementById("refresh-btn"),
  fromBtn: document.getElementById("from-token-btn"),
  toBtn: document.getElementById("to-token-btn"),
  fromMenu: document.getElementById("from-token-menu"),
  toMenu: document.getElementById("to-token-menu"),
  fromIcon: document.getElementById("from-token-icon"),
  toIcon: document.getElementById("to-token-icon"),
  fromSymbol: document.getElementById("from-token-symbol"),
  toSymbol: document.getElementById("to-token-symbol"),
  btnLabel: document.querySelector("#submit-btn .btn-label"),
  btnSpinner: document.querySelector("#submit-btn .btn-spinner"),
};

const tokenOptionTemplate = document.getElementById("token-option-template");
const formatUSD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
const formatToken = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 6,
});

function setStatus(message, active = false) {
  elements.priceStatus.classList.toggle("active", active);
  const [title, subtitle] = elements.priceStatus.querySelectorAll(
    "strong, small"
  );
  if (title) title.textContent = active ? "Oracle synced" : "Fetching prices";
  if (subtitle) subtitle.textContent = message;
}

async function fetchPrices() {
  state.loadingPrices = true;
  elements.refreshBtn.disabled = true;
  setStatus("Connecting to oracle…", false);

  try {
    const response = await fetch(PRICE_URL);
    if (!response.ok) throw new Error("Unable to reach price oracle.");
    const data = await response.json();
    const tokens = data
      .filter((item) => item.price && Number(item.price) > 0)
      .map((item) => ({
        symbol: item.currency?.toUpperCase(),
        priceUSD: Number(item.price),
      }))
      .filter((item) => item.symbol)
      .sort((a, b) => b.priceUSD - a.priceUSD);

    state.tokens = tokens;
    state.priceMap = tokens.reduce((all, token) => {
      all[token.symbol] = token.priceUSD;
      return all;
    }, {});
    state.lastUpdated = new Date();
    if (!state.priceMap[state.fromSymbol]) {
      state.fromSymbol = tokens[0]?.symbol;
    }
    if (!state.priceMap[state.toSymbol] || state.fromSymbol === state.toSymbol) {
      state.toSymbol = tokens.find((t) => t.symbol !== state.fromSymbol)?.symbol;
    }

    populateTokenMenus();
    refreshTokenDisplays();
    computeOutput();
    setStatus("Live prices updated just now.", true);
    if (state.lastUpdated) {
      elements.slippageText.textContent = `Last refreshed: ${state.lastUpdated.toLocaleTimeString()}`;
    }
  } catch (err) {
    showError(err.message || "Failed to load prices.");
    setStatus("Unable to fetch prices. Retry?", false);
  } finally {
    state.loadingPrices = false;
    elements.refreshBtn.disabled = false;
  }
}

function populateTokenMenus() {
  [elements.fromMenu, elements.toMenu].forEach((menu) => {
    menu.innerHTML = "";
  });

  state.tokens.forEach((token) => {
    const fromNode = createTokenOption(token, "from");
    const toNode = createTokenOption(token, "to");
    elements.fromMenu.appendChild(fromNode);
    elements.toMenu.appendChild(toNode);
  });
}

function createTokenOption(token, type) {
  const clone = tokenOptionTemplate.content.firstElementChild.cloneNode(true);
  clone.dataset.symbol = token.symbol;
  clone.querySelector(".token-symbol").textContent = token.symbol;
  clone.querySelector(".token-price").textContent = formatUSD.format(
    token.priceUSD
  );
  const icon = clone.querySelector("img");
  icon.src = `${ICON_BASE}/${token.symbol}.svg`;
  icon.alt = `${token.symbol} icon`;
  icon.onerror = () => {
    icon.onerror = null;
    icon.src =
      "https://dummyimage.com/64x64/141420/ffffff.png&text=" +
      token.symbol.slice(0, 3);
  };
  clone.addEventListener("click", () => {
    if (type === "from") {
      state.fromSymbol = token.symbol;
    } else {
      state.toSymbol = token.symbol;
    }
    closeMenus();
    refreshTokenDisplays();
    computeOutput();
  });
  return clone;
}

function refreshTokenDisplays() {
  const from = state.priceMap[state.fromSymbol];
  const to = state.priceMap[state.toSymbol];
  elements.fromSymbol.textContent = state.fromSymbol || "—";
  elements.toSymbol.textContent = state.toSymbol || "—";
  setIcon(elements.fromIcon, state.fromSymbol);
  setIcon(elements.toIcon, state.toSymbol);
  elements.fromHint.textContent = from ? formatUSD.format(from) : "—";
  elements.toHint.textContent = to ? formatUSD.format(to) : "—";
}

function setIcon(target, symbol) {
  if (!symbol) {
    target.removeAttribute("src");
    return;
  }
  target.src = `${ICON_BASE}/${symbol}.svg`;
  target.alt = `${symbol} icon`;
  target.onerror = () => {
    target.onerror = null;
    target.src =
      "https://dummyimage.com/64x64/141420/ffffff.png&text=" +
      symbol.slice(0, 3);
  };
}

function computeOutput() {
  const amount = Number(state.amount);
  const fromPrice = state.priceMap[state.fromSymbol];
  const toPrice = state.priceMap[state.toSymbol];

  if (!amount || !fromPrice || !toPrice || amount <= 0) {
    elements.outputInput.value = "";
    elements.rateText.textContent = "Exchange rate will appear here.";
    updateButtonState();
    return;
  }

  const output = (amount * fromPrice) / toPrice;
  elements.outputInput.value = formatToken.format(output);
  const rate = fromPrice / toPrice;
  elements.rateText.textContent = `1 ${state.fromSymbol} = ${formatToken.format(
    rate
  )} ${state.toSymbol}`;
  updateButtonState();
}

function updateButtonState() {
  const error = validate();
  elements.submitBtn.disabled = Boolean(error);
  elements.btnLabel.textContent = error ? error : "Confirm swap";
}

function validate() {
  if (!state.amount || Number(state.amount) <= 0) {
    return "Enter a positive amount";
  }
  if (state.fromSymbol === state.toSymbol) {
    return "Select two different tokens";
  }
  if (
    !state.priceMap[state.fromSymbol] ||
    !state.priceMap[state.toSymbol]
  ) {
    return "Waiting for live prices";
  }
  return "";
}

function showError(message = "", isSuccess = false) {
  elements.errorBox.textContent = message;
  elements.errorBox.classList.toggle("success", isSuccess);
}

function toggleMenu(menu) {
  closeMenus(menu);
  menu.classList.toggle("open");
}

function closeMenus(except) {
  [elements.fromMenu, elements.toMenu].forEach((menu) => {
    if (menu !== except) menu.classList.remove("open");
  });
}

function swapTokens() {
  [state.fromSymbol, state.toSymbol] = [state.toSymbol, state.fromSymbol];
  refreshTokenDisplays();
  computeOutput();
}

function simulateSwap() {
  elements.submitBtn.classList.add("loading");
  elements.submitBtn.disabled = true;
  elements.btnLabel.textContent = "Routing best price…";
  showError("");

  setTimeout(() => {
    elements.submitBtn.classList.remove("loading");
    elements.btnLabel.textContent = "Confirm swap";
    showError(
      `Success! Swapped ${state.amount} ${state.fromSymbol} for approximately ${elements.outputInput.value} ${state.toSymbol}.`,
      true
    );
    updateButtonState();
  }, 1500);
}

function bindEvents() {
  elements.amountInput.addEventListener("input", (e) => {
    state.amount = e.target.value;
    computeOutput();
  });

  elements.refreshBtn.addEventListener("click", fetchPrices);
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const error = validate();
    if (error) {
      showError(error);
      return;
    }
    simulateSwap();
  });
  elements.fromBtn.addEventListener("click", () =>
    toggleMenu(elements.fromMenu)
  );
  elements.toBtn.addEventListener("click", () => toggleMenu(elements.toMenu));
  elements.swapToggle = document.getElementById("swap-toggle");
  elements.swapToggle.addEventListener("click", swapTokens);

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".token-select")) {
      closeMenus();
    }
  });
}

async function init() {
  bindEvents();
  await fetchPrices();
}

init();
