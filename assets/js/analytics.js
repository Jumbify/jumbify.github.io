if (location.hostname === "jumbify.com") {
	window.va = window.va || function () {
		(window.vaq = window.vaq || []).push(arguments);
	};
	const script = document.createElement("script");
	script.src = "/_vercel/insights/script.js";
	document.head.append(script);
	document.querySelectorAll('.home-page nav a, a[href^="mailto:"]').forEach(link => {
		link.addEventListener("click", () => window.va("event", {
			name: (link.querySelector("h2") || link).textContent.trim() + " click", data: { page: location.pathname }
		}));
	});
}
