"use client";

export default function ThemeToggle() {
  function toggle() {
    const cur =
      document.documentElement.getAttribute("data-theme") || "light";
    const next = cur === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <button
      onClick={toggle}
      aria-label="Switch theme"
      className="nav-btn"
    >
      ◐
    </button>
  );
}
