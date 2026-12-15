(() => {
	"use strict";

	const catalog = document.querySelector("#catalog");
	const template = document.querySelector("#product-template");
	const statuses = new Set(["available", "coming-soon", "sold-out"]);
	let viewerModule;

	function httpsUrl(value) {
		if (typeof value !== "string" || !value) return null;
		try {
			const url = new URL(value);
			return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
		} catch {
			return null;
		}
	}

	function imageUrl(value) {
		if (typeof value !== "string" || !value) return null;
		try {
			const url = new URL(value, window.location.origin);
			return url.origin === window.location.origin || httpsUrl(value) ? url.href : null;
		} catch {
			return null;
		}
	}

	function validateCatalog(data) {
		if (!data || !Array.isArray(data.products)) throw new Error("Invalid product list");
		const ids = new Set();
		for (const product of data.products) {
			if (!product || typeof product.id !== "string" || !/^[a-z0-9-]+$/.test(product.id) || ids.has(product.id) ||
				typeof product.name !== "string" || !product.name.trim() || typeof product.description !== "string" ||
				!Array.isArray(product.options) || !product.options.length) throw new Error("Invalid product");
			ids.add(product.id);
			const optionIds = new Set();
			for (const option of product.options) {
				if (!option || typeof option.id !== "string" || !/^[a-z0-9-]+$/.test(option.id) || optionIds.has(option.id) ||
					typeof option.name !== "string" || !option.name.trim() || !["digital", "physical"].includes(option.type) ||
					!statuses.has(option.status) ||
					(option.status === "available" && !httpsUrl(option.url))) throw new Error("Invalid product option");
				optionIds.add(option.id);
			}
		}
	}

	async function addModelPreview(card, product) {
		const source = imageUrl(product.model);
		if (!source) return;
		const visual = card.querySelector(".product-visual");
		const image = card.querySelector(".product-image");
		const status = card.querySelector(".model-status");
		status.hidden = false;
		status.textContent = "Loading 3D preview…";
		try {
			viewerModule ||= import("/assets/vendor/model-viewer.min.js");
			await viewerModule;
			if (!card.isConnected) return;
			const viewer = document.createElement("model-viewer");
			const orbit = product.modelOrbit || "-25deg 75deg 145%";
			viewer.className = "product-model";
			viewer.setAttribute("alt", product.modelAlt || `Interactive 3D model of ${product.name}`);
			viewer.setAttribute("camera-controls", "");
			viewer.setAttribute("touch-action", "pan-y");
			viewer.setAttribute("disable-pan", "");
			viewer.setAttribute("interaction-prompt", "none");
			if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
				viewer.setAttribute("auto-rotate", "");
				viewer.setAttribute("rotation-per-second", "6deg");
				viewer.setAttribute("auto-rotate-delay", "3000");
			}
			viewer.setAttribute("camera-orbit", orbit);
			viewer.setAttribute("field-of-view", "32deg");
			viewer.setAttribute("min-camera-orbit", "auto auto 25%");
			viewer.setAttribute("max-camera-orbit", "auto auto 200%");
			viewer.setAttribute("shadow-intensity", "0.6");
			viewer.setAttribute("shadow-softness", "1");
			viewer.setAttribute("exposure", "1.1");
			viewer.setAttribute("loading", "eager");
			const progress = document.createElement("span");
			progress.slot = "progress-bar";
			viewer.append(progress);
			viewer.addEventListener("load", () => {
				viewer.classList.add("is-loaded");
				image.style.visibility = "hidden";
				status.textContent = "Drag to rotate";
			}, { once: true });
			viewer.addEventListener("error", () => {
				viewer.remove();
				image.style.visibility = "";
				status.textContent = "3D preview unavailable";
			});
			viewer.src = source;
			visual.append(viewer);
		} catch {
			status.textContent = "3D preview unavailable";
		}
	}

	function renderProduct(product) {
		const card = template.content.firstElementChild.cloneNode(true);
		const name = card.querySelector(".product-name");
		name.textContent = product.name;
		name.id = `product-${product.id}`;
		card.setAttribute("aria-labelledby", name.id);
		card.querySelector(".product-description").textContent = product.description;

		const image = card.querySelector(".product-image");
		const source = imageUrl(product.image);
		image.alt = product.imageAlt || product.name;
		if (source) {
			image.src = source;
			image.addEventListener("error", () => { image.hidden = true; }, { once: true });
		} else {
			image.hidden = true;
		}

		const links = card.querySelector(".product-links");
		product.options.forEach(option => {
			const link = document.createElement("a");
			link.className = "product-link";
			const title = document.createElement("span");
			title.className = "product-link-title";
			title.textContent = option.name;
			const subtitle = document.createElement("span");
			subtitle.className = "product-link-subtitle";
			if (option.status === "available") {
				link.href = httpsUrl(option.url);
				link.addEventListener("click", () => window.va?.("event", {
					name: "Product click", data: { product: product.id, option: option.id }
				}));
				subtitle.textContent = option.label || "";
				subtitle.hidden = !option.label;
			} else {
				subtitle.textContent = option.status === "sold-out" ? "Sold out" : "Coming Soon";
				link.setAttribute("role", "link");
				link.setAttribute("aria-disabled", "true");
				link.setAttribute("aria-label", `${option.name} — ${subtitle.textContent}`);
				link.tabIndex = 0;
			}
			link.append(title, subtitle);
			links.append(link);
		});
		if (product.model) addModelPreview(card, product);
		return card;
	}

	async function loadCatalog() {
		catalog.setAttribute("aria-busy", "true");
		try {
			const response = await fetch("/store/products.json", { cache: "no-cache" });
			if (!response.ok) throw new Error("Catalog request failed");
			const data = await response.json();
			validateCatalog(data);
			const cards = data.products.map(renderProduct);
			catalog.replaceChildren(...cards);
			if (!cards.length) {
				const message = document.createElement("p");
				message.className = "catalog-message";
				message.textContent = "No products yet.";
				catalog.append(message);
			}
		} catch {
			const message = document.createElement("div");
			message.className = "catalog-message";
			message.setAttribute("role", "alert");
			message.textContent = "The collection couldn’t load. Please try again in a moment.";
			const retry = document.createElement("button");
			retry.type = "button";
			retry.className = "retry-button";
			retry.textContent = "Try again";
			retry.addEventListener("click", loadCatalog);
			message.append(retry);
			catalog.replaceChildren(message);
		} finally {
			catalog.setAttribute("aria-busy", "false");
		}
	}

	loadCatalog();
})();
